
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
