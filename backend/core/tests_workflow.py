
from django.core.management import call_command
from django.test import TestCase
from rest_framework.exceptions import PermissionDenied, ValidationError

from .models import Role, Status, Task, User
from .workflow import actor_role, check_transition


class WorkflowRulesTest(TestCase):

    @classmethod
    def setUpTestData(cls):
        call_command('seed_demo', verbosity=0)

    def setUp(self):
        self.student = User.objects.get(username='ananya')
        self.other_student = User.objects.get(username='karthik')
        self.mentor = User.objects.get(username='rahul')
        self.admin = User.objects.get(username='meera')

    def test_actor_role(self):
        task = Task.objects.get(pk='T-103')

        self.assertEqual(actor_role(self.student, task), 'student')
        self.assertEqual(actor_role(self.mentor, task), 'mentor')
        self.assertEqual(actor_role(self.admin, task), 'admin')
        self.assertIsNone(actor_role(self.other_student, task))

    def test_student_can_start_task(self):
        task = Task.objects.get(pk='T-110')

        check_transition(self.student, task, Status.IN_PROGRESS)

    def test_student_cannot_skip_steps(self):
        task = Task.objects.get(pk='T-110')

        with self.assertRaises(ValidationError):
            check_transition(self.student, task, Status.IN_REVIEW)

    def test_student_can_block_with_reason(self):
        task = Task.objects.get(pk='T-103')

        with self.assertRaises(ValidationError):
            check_transition(self.student, task, Status.BLOCKED)

        check_transition(
            self.student, task, Status.BLOCKED,
            reason='Waiting for test data'
        )

    def test_mentor_must_give_feedback_when_returning_task(self):
        task = Task.objects.get(pk='T-106')

        with self.assertRaises(ValidationError):
            check_transition(self.mentor, task, Status.IN_PROGRESS)

        check_transition(
            self.mentor, task, Status.IN_PROGRESS,
            feedback='Please fix the issue'
        )

    def test_admin_cannot_change_tasks(self):
        task = Task.objects.get(pk='T-110')

        with self.assertRaises(PermissionDenied):
            check_transition(self.admin, task, Status.IN_PROGRESS)

    def test_other_student_cannot_change_task(self):
        task = Task.objects.get(pk='T-103')

        with self.assertRaises(PermissionDenied):
            check_transition(
                self.other_student,
                task,
                Status.BLOCKED,
                reason='Testing permission'
            )

    def test_invalid_transition_is_rejected(self):
        task = Task.objects.get(pk='T-110')

        with self.assertRaises(ValidationError):
            check_transition(self.student, task, Status.COMPLETED)


from rest_framework.test import APITestCase  # noqa: E402


class WorkflowThroughAPITest(APITestCase):
    """Every move in the transition table, and every kind of refusal, through the real API.
    Demo tasks (attendance team, mentor rahul): T-110/T-112/T-115 todo, T-103 in_progress, T-106/T-104 in_review,
    T-107 blocked, T-101 completed (all ananya); T-117 in_progress (karthik); T-121 in_review (sneha)."""

    @classmethod
    def setUpTestData(cls):
        call_command('seed_demo', verbosity=0)

    def as_user(self, username):
        self.client.force_authenticate(User.objects.get(username=username))

    def move(self, task_id, status, **extra):
        return self.client.patch(f'/api/tasks/{task_id}/', {'status': status, **extra}, format='json')

    def test_every_allowed_move(self):
        cases = [
            ('ananya', 'T-110', 'in_progress', {}),                              # start (student)
            ('rahul', 'T-112', 'in_progress', {}),                               # start (mentor)
            ('ananya', 'T-103', 'in_review', {}),                                # submit (student)
            ('rahul', 'T-106', 'completed', {}),                                 # approve (mentor)
            ('rahul', 'T-104', 'in_progress', {'note': 'Handle the timeout.'}),  # return with feedback (mentor)
            ('ananya', 'T-115', 'blocked', {'blockedReason': 'No access yet'}),  # block from To do (student)
            ('rahul', 'T-117', 'blocked', {'blockedReason': 'Server down'}),     # block from In progress (mentor)
            ('rahul', 'T-121', 'blocked', {'blockedReason': 'Needs data'}),      # block from In review (mentor)
            ('ananya', 'T-107', 'in_progress', {}),                              # unblock (student)
            ('rahul', 'T-101', 'in_progress', {}),                               # reopen (mentor)
        ]
        for who, task_id, status, extra in cases:
            with self.subTest(who=who, task=task_id, to=status):
                self.as_user(who)
                r = self.move(task_id, status, **extra)
                self.assertEqual(r.status_code, 200, r.data)
                self.assertEqual(r.data['status'], status)

    def test_moves_that_do_not_exist_are_400(self):
        self.as_user('rahul')
        for task_id, status in [('T-110', 'completed'), ('T-110', 'in_review'), ('T-101', 'todo'), ('T-107', 'completed')]:
            with self.subTest(task=task_id, to=status):
                r = self.move(task_id, status)
                self.assertEqual(r.status_code, 400)
                self.assertIn("Can't move a task from", r.data['status'][0])
        self.assertEqual(self.move('T-110', 'done').status_code, 400)  # not a status at all

    def test_wrong_person_is_403_with_a_clear_message(self):
        self.as_user('ananya')
        self.assertEqual(self.move('T-106', 'completed').data['detail'], 'Only the mentor can approve work in review.')
        self.assertEqual(self.move('T-106', 'in_progress', note='x').data['detail'], 'Only the mentor can return work with feedback.')
        self.assertEqual(self.move('T-101', 'in_progress').data['detail'], 'Only the mentor can reopen a completed task.')
        self.as_user('rahul')
        self.assertEqual(self.move('T-103', 'in_review').data['detail'], 'Only the student this task is assigned to can submit it for review.')
        self.as_user('meera')
        r = self.move('T-110', 'in_progress')
        self.assertEqual((r.status_code, r.data['detail']), (403, 'Admins can view tasks but not change them.'))

    def test_other_students_and_other_mentors_cannot_see_the_task(self):
        for who in ('karthik', 'fathima'):
            with self.subTest(who=who):
                self.as_user(who)
                self.assertEqual(self.move('T-110', 'in_progress').status_code, 404)

    def test_required_feedback_and_reason(self):
        self.as_user('rahul')
        self.assertIn('feedback', self.move('T-106', 'in_progress').data)
        self.assertIn('feedback', self.client.post('/api/tasks/T-106/review/', {'decision': 'returned'}, format='json').data)
        self.as_user('ananya')
        self.assertIn('blockedReason', self.move('T-103', 'blocked').data)

    def test_new_tasks_cannot_skip_the_workflow(self):
        self.as_user('rahul')
        for status in ('in_review', 'completed'):
            with self.subTest(status=status):
                r = self.client.post('/api/tasks/', {'projectId': 'attendance', 'title': 'Skip', 'status': status}, format='json')
                self.assertIn('status', r.data)
        r = self.client.post('/api/tasks/', {'projectId': 'attendance', 'title': 'Fine', 'status': 'in_progress'}, format='json')
        self.assertEqual(r.status_code, 201)
