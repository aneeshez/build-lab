"""
API tests for every task rule. Run:  python manage.py test
Uses the demo data (seed_demo): meera = admin, rahul = mentor of "attendance",
fathima = mentor of "library", ananya and karthik = students in "attendance".
"""
from datetime import timedelta

from django.core.management import call_command
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import Sprint, Task, User


class BuildLabAPITest(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_demo', verbosity=0)

    def as_user(self, username):
        self.client.force_authenticate(User.objects.get(username=username))

    def patch(self, task_id, body):
        return self.client.patch(f'/api/tasks/{task_id}/', body, format='json')

    # ---------------------------------------------------------------- login

    def test_login_gives_a_token_and_the_user(self):
        r = self.client.post('/api/auth/login/', {'username': 'ananya', 'password': 'buildlab123'}, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data['user']['role'], 'student')
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {r.data["token"]}')
        self.assertEqual(self.client.get('/api/me/').data['id'], 'ananya')

    def test_wrong_password_is_refused(self):
        r = self.client.post('/api/auth/login/', {'username': 'ananya', 'password': 'nope'}, format='json')
        self.assertEqual(r.status_code, 400)

    def test_api_needs_login(self):
        self.assertEqual(self.client.get('/api/tasks/').status_code, 401)

    # ---------------------------------------------------------------- who sees which tasks

    def test_each_role_sees_its_own_tasks(self):
        self.as_user('ananya')
        self.assertEqual({t['assigneeId'] for t in self.client.get('/api/tasks/').data}, {'ananya'})
        self.as_user('rahul')
        self.assertEqual({t['projectId'] for t in self.client.get('/api/tasks/').data}, {'attendance'})
        self.as_user('meera')
        self.assertEqual(len(self.client.get('/api/tasks/').data), Task.objects.count())

    def test_others_tasks_are_hidden(self):
        self.as_user('ananya')
        self.assertEqual(self.client.get('/api/tasks/T-113/').status_code, 404)  # Karthik's
        self.as_user('fathima')
        self.assertEqual(self.client.get('/api/tasks/T-108/').status_code, 404)  # another mentor's project

    def test_filters(self):
        self.as_user('rahul')
        r = self.client.get('/api/tasks/?status=in_review&assignee=ananya')
        self.assertTrue(r.data and all(t['status'] == 'in_review' and t['assigneeId'] == 'ananya' for t in r.data))
        self.assertTrue(all(t['sprintId'] == 'S-04' for t in self.client.get('/api/tasks/?sprint=S-04').data))

    def test_task_detail_returns_full_task_to_a_user_who_can_see_it(self):
        self.as_user('rahul')
        r = self.client.get('/api/tasks/T-110/')
        self.assertEqual(r.status_code, 200)
        self.assertEqual((r.data['id'], r.data['projectId'], r.data['assigneeId']), ('T-110', 'attendance', 'ananya'))
        self.assertIn('history', r.data)

    # ---------------------------------------------------------------- creating and assigning

    def new_task(self, **extra):
        body = {'projectId': 'attendance', 'title': 'Add a dark login page', 'assigneeId': 'karthik', 'priority': 'high',
                'dueDate': (timezone.localdate() + timedelta(days=3)).isoformat(), 'sprintId': 'S-04', 'tag': 'Frontend', **extra}
        return self.client.post('/api/tasks/', body, format='json')

    def test_mentor_creates_and_assigns_a_task(self):
        self.as_user('rahul')
        r = self.new_task()
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data['assigneeId'], 'karthik')
        self.assertEqual([h['type'] for h in r.data['history']], ['created', 'assigned'])
        self.assertTrue(r.data['id'].startswith('T-'))

    def test_only_the_mentor_creates_tasks(self):
        for who in ('ananya', 'meera', 'fathima'):
            self.as_user(who)
            self.assertIn(self.new_task().status_code, (403, 404), who)

    def test_task_form_is_validated(self):
        self.as_user('rahul')
        self.assertIn('title', self.new_task(title=' ').data)
        self.assertIn('assigneeId', self.new_task(assigneeId='aditya.lib').data)  # not in this team
        self.assertIn('dueDate', self.new_task(dueDate='2020-01-01').data)
        self.assertIn('blockedReason', self.new_task(status='blocked').data)

    def test_mentor_reassigns_and_edits(self):
        self.as_user('rahul')
        r = self.patch('T-110', {'assigneeId': 'sneha', 'priority': 'high', 'title': 'Filters on the export'})
        self.assertEqual(r.status_code, 200)
        types = [h['type'] for h in r.data['history']]
        self.assertIn('assigned', types)
        self.assertIn('edited', types)

    # ---------------------------------------------------------------- student workflow

    def test_student_starts_submits_and_cannot_approve(self):
        self.as_user('ananya')
        self.assertEqual(self.patch('T-110', {'status': 'in_progress'}).status_code, 200)
        r = self.patch('T-110', {'status': 'in_review'})
        self.assertEqual(r.status_code, 200)
        self.assertIsNotNone(r.data['submittedAt'])
        self.assertEqual(self.patch('T-110', {'status': 'completed'}).status_code, 403)

    def test_student_cannot_edit_or_skip_steps(self):
        self.as_user('ananya')
        self.assertEqual(self.patch('T-110', {'title': 'Mine now'}).status_code, 403)
        self.assertEqual(self.patch('T-110', {'priority': 'high'}).status_code, 403)
        self.assertEqual(self.patch('T-110', {'status': 'in_review'}).status_code, 400)  # todo -> in_review skips a step

    def test_student_blocks_with_a_reason_and_unblocks(self):
        self.as_user('ananya')
        self.assertIn('blockedReason', self.patch('T-103', {'status': 'blocked'}).data)
        r = self.patch('T-103', {'status': 'blocked', 'blockedReason': 'No test data yet', 'note': 'No test data yet'})
        self.assertEqual(r.data['blockedReason'], 'No test data yet')
        self.assertEqual(r.data['history'][-1]['note'], 'No test data yet')
        r = self.patch('T-103', {'status': 'in_progress'})
        self.assertEqual((r.data['status'], r.data['blockedReason']), ('in_progress', ''))

    # ---------------------------------------------------------------- review

    def test_mentor_returns_with_feedback_then_student_resubmits_and_mentor_approves(self):
        self.as_user('rahul')
        self.assertIn('feedback', self.patch('T-106', {'status': 'in_progress'}).data)  # feedback is required
        r = self.patch('T-106', {'status': 'in_progress', 'note': 'Add the Reports link for staff.'})
        self.assertEqual(r.data['history'][-1]['note'], 'Add the Reports link for staff.')

        self.as_user('ananya')
        feedback = self.client.get('/api/tasks/T-106/').data['history'][-1]
        self.assertEqual((feedback['from'], feedback['to'], feedback['by']), ('in_review', 'in_progress', 'Rahul Menon'))
        self.assertEqual(self.patch('T-106', {'status': 'in_review'}).status_code, 200)

        self.as_user('rahul')
        self.assertEqual(self.patch('T-106', {'status': 'completed'}).data['status'], 'completed')

    def test_admin_only_watches_tasks(self):
        self.as_user('meera')
        self.assertEqual(self.patch('T-106', {'status': 'completed'}).status_code, 403)
        self.assertEqual(self.client.delete('/api/tasks/T-106/').status_code, 403)

    def test_mentor_deletes_a_task(self):
        self.as_user('rahul')
        self.assertEqual(self.client.delete('/api/tasks/T-127/').status_code, 204)
        self.assertFalse(Task.objects.filter(pk='T-127').exists())

    def test_deleted_codes_are_never_reused(self):
        self.as_user('rahul')
        first = self.new_task().data['id']
        self.client.delete(f'/api/tasks/{first}/')
        self.assertNotEqual(self.new_task().data['id'], first)

    # ---------------------------------------------------------------- Day 6: assign, submit, review

    def post(self, path, body):
        return self.client.post(path, body, format='json')

    def test_assign_endpoint(self):
        self.as_user('rahul')
        r = self.post('/api/tasks/T-110/assign/', {'studentId': 'karthik', 'note': 'Karthik knows the export code'})
        self.assertEqual(r.data['assigneeId'], 'karthik')
        task = Task.objects.get(pk='T-110')
        self.assertEqual((task.assignments.last().student.username, task.assignments.last().note), ('karthik', 'Karthik knows the export code'))
        self.assertIn('studentId', self.post('/api/tasks/T-110/assign/', {'studentId': 'aditya.lib'}).data)  # other team
        self.assertIsNone(self.post('/api/tasks/T-110/assign/', {'studentId': None}).data['assigneeId'])  # unassign
        for who in ('ananya', 'meera'):
            self.as_user(who)
            self.assertEqual(self.post('/api/tasks/T-112/assign/', {'studentId': 'sneha'}).status_code, 403)

    def test_submit_endpoint_counts_attempts(self):
        self.as_user('ananya')
        r = self.post('/api/tasks/T-108/submit/', {'note': 'Menu fixed for tablets', 'link': 'https://github.com/x/pull/7'})
        self.assertEqual(r.status_code, 201)
        self.assertEqual((r.data['task']['status'], r.data['submission']['attempt']), ('in_review', 2))  # T-108 was returned once
        self.assertEqual(r.data['submission']['link'], 'https://github.com/x/pull/7')
        self.assertIn('link', self.post('/api/tasks/T-103/submit/', {'link': 'not a link'}).data)
        self.assertEqual(self.post('/api/tasks/T-110/submit/', {}).status_code, 400)  # To do: start it first
        self.as_user('karthik')
        self.assertEqual(self.post('/api/tasks/T-103/submit/', {}).status_code, 404)  # not his task

    def test_review_endpoint_approve_and_return(self):
        self.as_user('rahul')
        self.assertIn('decision', self.post('/api/tasks/T-106/review/', {'decision': 'maybe'}).data)
        self.assertIn('feedback', self.post('/api/tasks/T-106/review/', {'decision': 'returned'}).data)
        r = self.post('/api/tasks/T-106/review/', {'decision': 'returned', 'feedback': 'Add the Reports link.'})
        self.assertEqual((r.status_code, r.data['task']['status'], r.data['review']['decision']), (201, 'in_progress', 'returned'))
        self.assertIn('status', self.post('/api/tasks/T-106/review/', {'decision': 'approved'}).data)  # not in review now
        r = self.post('/api/tasks/T-113/review/', {'decision': 'approved'})
        self.assertEqual(r.data['task']['status'], 'completed')
        self.as_user('ananya')
        self.assertEqual(self.post('/api/tasks/T-104/review/', {'decision': 'approved'}).status_code, 403)

    def test_submissions_history(self):
        self.as_user('ananya')
        self.post('/api/tasks/T-108/submit/', {'note': 'Fixed'})
        subs = self.client.get('/api/tasks/T-108/submissions/').data
        self.assertEqual([s['attempt'] for s in subs], [1, 2])
        self.assertEqual(subs[0]['review']['decision'], 'returned')
        self.assertIsNone(subs[1]['review'])
        self.as_user('karthik')
        self.assertEqual(self.client.get('/api/tasks/T-108/submissions/').status_code, 404)

    def test_patch_also_writes_submission_and_review(self):
        self.as_user('ananya')
        self.patch('T-103', {'status': 'in_review'})
        self.as_user('rahul')
        self.patch('T-103', {'status': 'completed'})
        sub = Task.objects.get(pk='T-103').submissions.get()
        self.assertEqual((sub.student.username, sub.review.decision, sub.review.reviewer.username), ('ananya', 'approved', 'rahul'))

    def test_teams(self):
        self.as_user('rahul')
        p = self.client.get('/api/projects/attendance/').data
        self.assertEqual((p['teamName'], p['mentorId'], p['members']), ('Attendance app', 'rahul', 4))
        self.as_user('meera')
        self.client.patch('/api/projects/lab/', {'mentorId': 'rahul'}, format='json')
        self.as_user('rahul')
        self.assertEqual(sorted(p['id'] for p in self.client.get('/api/projects/').data), ['attendance', 'lab'])

    # ---------------------------------------------------------------- sprints

    def test_mentor_plans_sprints_and_one_is_active(self):
        self.as_user('rahul')
        r = self.client.post('/api/sprints/', {'projectId': 'attendance', 'name': 'Sprint 06', 'goal': 'Polish',
                                               'startDate': '2027-01-04', 'endDate': '2027-01-17'}, format='json')
        self.assertEqual(r.status_code, 201)
        self.assertIn('endDate', self.client.post('/api/sprints/', {'projectId': 'attendance', 'name': 'Bad',
                                                                    'startDate': '2027-02-10', 'endDate': '2027-02-01'}, format='json').data)
        self.client.patch('/api/sprints/S-05/', {'status': 'active'}, format='json')
        self.assertEqual(Sprint.objects.get(pk='S-04').status, 'completed')

    def test_students_read_sprints_but_cannot_change_them(self):
        self.as_user('ananya')
        self.assertEqual({s['projectId'] for s in self.client.get('/api/sprints/').data}, {'attendance'})
        self.assertEqual(self.client.patch('/api/sprints/S-04/', {'name': 'Mine'}, format='json').status_code, 403)

    # ---------------------------------------------------------------- projects and people

    def test_admin_assigns_mentors_and_mentor_edits_description(self):
        self.as_user('meera')
        self.assertEqual(self.client.patch('/api/projects/lab/', {'mentorId': 'fathima'}, format='json').data['mentorId'], 'fathima')
        self.as_user('rahul')
        self.assertEqual(self.client.patch('/api/projects/attendance/', {'mentorId': 'rahul'}, format='json').status_code, 403)
        r = self.client.patch('/api/projects/attendance/', {'description': 'New words'}, format='json')
        self.assertEqual(r.data['description'], 'New words')

    def test_admin_creates_a_project(self):
        self.as_user('meera')
        body = {'name': 'Hostel mess feedback', 'teamName': 'Mess feedback', 'mentorId': 'rahul', 'description': 'Rate meals.'}
        r = self.client.post('/api/projects/', body, format='json')
        self.assertEqual(r.status_code, 201)
        self.assertEqual((r.data['id'], r.data['mentorId'], r.data['members']), ('mess-feedback', 'rahul', 0))
        self.assertIn('name', self.client.post('/api/projects/', body, format='json').data)  # same name again
        self.assertIn('name', self.client.post('/api/projects/', {'name': ' '}, format='json').data)
        self.assertIn('mentorId', self.client.post('/api/projects/', {'name': 'X app', 'mentorId': 'ananya'}, format='json').data)
        # The new project's mentor sees it and can plan in it.
        self.as_user('rahul')
        self.assertIn('mess-feedback', [p['id'] for p in self.client.get('/api/projects/').data])

    def test_only_admin_creates_projects(self):
        for who in ('rahul', 'ananya'):
            self.as_user(who)
            self.assertEqual(self.client.post('/api/projects/', {'name': 'Mine'}, format='json').status_code, 403)

    def test_student_sees_only_their_project(self):
        self.as_user('ananya')
        self.assertEqual([p['id'] for p in self.client.get('/api/projects/').data], ['attendance'])

    def test_admin_creates_people_who_can_log_in(self):
        self.as_user('meera')
        body = {'username': 'new.student', 'name': 'New Student', 'email': 'new@college.edu.in', 'role': 'student',
                'teamId': 'attendance', 'title': 'Frontend', 'password': 'welcome123'}
        self.assertEqual(self.client.post('/api/users/', body, format='json').status_code, 201)
        self.assertIn('username', self.client.post('/api/users/', body, format='json').data)  # taken
        for role, name in (('mentor', 'new.mentor'), ('admin', 'new.admin')):
            self.assertEqual(self.client.post('/api/users/', {**body, 'username': name, 'role': role}, format='json').status_code, 201)
        self.client.force_authenticate(None)
        r = self.client.post('/api/auth/login/', {'username': 'new.student', 'password': 'welcome123'}, format='json')
        self.assertEqual(r.data['user']['teamId'], 'attendance')

    def test_only_admin_manages_people(self):
        self.as_user('rahul')
        self.assertEqual(self.client.post('/api/users/', {'username': 'x', 'name': 'X', 'password': '12345678'}, format='json').status_code, 403)
        self.as_user('meera')
        self.assertEqual(self.client.patch('/api/users/meera/', {'role': 'student'}, format='json').status_code, 403)  # own role
        self.assertEqual(self.client.patch('/api/users/karthik/', {'role': 'mentor'}, format='json').data['role'], 'mentor')

    def test_only_admins_can_open_django_admin(self):
        self.assertTrue(self.client.login(username='meera', password='buildlab123'))
        self.assertEqual(self.client.get('/admin/').status_code, 200)
        self.client.logout()
        self.client.login(username='rahul', password='buildlab123')
        self.assertEqual(self.client.get('/admin/').status_code, 302)  # sent to the admin login page

    def test_overview_and_member_details_access(self):
        self.as_user('meera')
        data = self.client.get('/api/overview/').data
        self.assertEqual(sum(sum(p['counts'].values()) for p in data['projects']), 145)
        self.as_user('rahul')
        self.assertEqual(self.client.get('/api/overview/').status_code, 403)
        self.assertEqual(self.client.get('/api/members/ananya/').data['member']['mentor'], 'Rahul Menon')
        self.as_user('fathima')
        self.assertEqual(self.client.get('/api/members/ananya/').status_code, 403)


class SeedWithoutTasksTest(APITestCase):
    def test_no_tasks_option_creates_only_users_and_projects(self):
        from .models import Project

        call_command('seed_demo', no_tasks=True, verbosity=0)
        self.assertEqual((Task.objects.count(), Sprint.objects.count()), (0, 0))
        self.assertEqual(Project.objects.count(), 6)
        self.assertTrue(User.objects.filter(username='ananya', role='student').exists())
