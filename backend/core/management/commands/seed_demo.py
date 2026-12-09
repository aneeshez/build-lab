"""
python manage.py seed_demo            fill an empty database with the Build Lab demo data
python manage.py seed_demo --reset    wipe Build Lab data first (keeps superusers)
python manage.py seed_demo --no-tasks only users and projects: no demo sprints or tasks

Every demo account uses the same password (default "buildlab123"; change it with --password).
Due dates are relative to today, so "late", "today" and "tomorrow" always make sense.
"""
from datetime import timedelta
from itertools import cycle

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from core.models import Project, Review, Role, Sprint, Status, Task, TaskAssignment, TaskEvent, TaskSubmission, Team, User

FLOW = [Status.TODO, Status.IN_PROGRESS, Status.IN_REVIEW, Status.COMPLETED]

ADMIN = ('meera', 'Dr. Meera Raghavan', 'Project coordinator', 3)

# id, name, team name, mentor (username, name, avatar), colour, description, counts per status, times sent back
PROJECTS = [
    ('attendance', 'Campus attendance app', 'Attendance app', ('rahul', 'Rahul Menon', 2), 'var(--accent)',
     'Students mark attendance with their college ID; staff see reports and defaulter lists.', None, 3),
    ('library', 'Library management system', 'Library system', ('fathima', 'Fathima Nazar', 3), 'var(--status-completed)',
     'Search, issue and return books, with fines and reservations.', dict(todo=3, in_progress=4, in_review=3, completed=16, blocked=0), 2),
    ('hostel', 'Hostel complaint portal', 'Hostel portal', ('anil', 'Anil Thomas', 6), 'var(--status-review)',
     'Hostel residents raise complaints and wardens track them to closure.', dict(todo=4, in_progress=4, in_review=3, completed=10, blocked=1), 4),
    ('canteen', 'Canteen pre-order app', 'Canteen app', ('divya', 'Divya Pillai', 4), 'var(--status-progress)',
     'Order canteen food ahead and pick it up without queueing.', dict(todo=5, in_progress=4, in_review=4, completed=12, blocked=0), 1),
    ('placement', 'Placement cell portal', 'Placement portal', ('nikhil', 'Nikhil Joseph', 4), 'var(--status-blocked)',
     'Drives, eligibility lists and applications for the placement cell.', dict(todo=7, in_progress=5, in_review=5, completed=4, blocked=2), 5),
    ('lab', 'Lab equipment tracker', 'Lab tracker', ('kavya', 'Kavya Reddy', 3), 'var(--status-blocked)',
     'Book lab equipment and track what is issued and returned.', dict(todo=7, in_progress=5, in_review=4, completed=4, blocked=2), 2),
]

ATTENDANCE_STUDENTS = [
    ('ananya', 'Ananya Iyer', 'Frontend', 1, 'CS21-014', '+91 98765 43210'),
    ('karthik', 'Karthik Subramanian', 'Backend', 4, 'CS21-021', '+91 98765 43221'),
    ('sneha', 'Sneha Kulkarni', 'Backend', 5, 'CS21-032', '+91 98765 43232'),
    ('arjun', 'Arjun Das', 'Frontend', 6, 'CS21-043', '+91 98765 43243'),
]

# Other teams' students (team id, how many).
OTHER_TEAMS = [('library', 5), ('hostel', 4), ('canteen', 5), ('placement', 5), ('lab', 4)]
OTHER_NAMES = [
    'Aditya Nair', 'Meghna Rao', 'Farhan Ali', 'Lakshmi Menon', 'Rohan Varghese', 'Nandana Pillai', 'Vivek Krishnan',
    'Sana Sheikh', 'Gautham Raj', 'Anjali Thomas', 'Harish Kumar', 'Diya Joseph', 'Kiran Babu', 'Pooja Shenoy',
    'Abhinav Menon', 'Riya George', 'Sidharth S', 'Aparna Iyer', 'Nikhil Varma', 'Fathima Rizwana', 'Joel Mathew',
    'Shreya Nambiar', 'Akash Pillai',
]

SPRINTS = [  # code, name, goal, start (days from today), end, status
    ('S-03', 'Sprint 03', 'Login, roles and the attendance database', -23, -10, Sprint.State.COMPLETED),
    ('S-04', 'Sprint 04', 'Faculty view, Excel export and college SSO', -9, 4, Sprint.State.ACTIVE),
    ('S-05', 'Sprint 05', 'Reports, parent SMS and release preparation', 5, 18, Sprint.State.PLANNED),
]

# Campus attendance app tasks: id, title, assignee, status, priority, due (days from today), tag, extras
ATTENDANCE_TASKS = [
    ('T-110', 'Filters on the attendance export', 'ananya', 'todo', 'medium', 5, 'Frontend', {}),
    ('T-112', 'Unit tests for the check-in API', 'ananya', 'todo', 'low', 7, 'Testing', {}),
    ('T-115', 'Update the faculty user guide', 'ananya', 'todo', 'low', 10, 'Docs', {}),
    ('T-108', 'Responsive faculty view', 'ananya', 'in_progress', 'high', 1, 'Frontend',
     {'description': 'Make the faculty attendance view work on tablets and phones. The menu must collapse under 768 px.',
      'returned': 'Fix the tablet menu: it overlaps the table at 768 px.'}),
    ('T-103', 'Export attendance to Excel for HODs', 'ananya', 'in_progress', 'medium', 3, 'Backend', {}),
    ('T-106', 'Role-based menu for students and staff', 'ananya', 'in_review', 'high', 0, 'Frontend',
     {'description': 'Students see My classes and My attendance; staff also see Reports and Settings.'}),
    ('T-104', 'Login with college SSO', 'ananya', 'in_review', 'high', 2, 'Backend', {'returned': 'Handle the SSO timeout error.'}),
    ('T-107', 'Import the holiday calendar', 'ananya', 'blocked', 'high', 0, 'Database', {'blocked': 'Waiting for the 2027 holiday list from the office.'}),
    ('T-101', 'Login and role selection screens', 'ananya', 'completed', 'low', -11, 'Frontend', {}),
    ('T-102', 'Project setup and repository', 'ananya', 'completed', 'low', -16, 'DevOps', {}),
    ('T-113', 'Defaulter list API', 'karthik', 'in_review', 'medium', 2, 'Backend',
     {'description': 'List students below 75% attendance for a class and date range.'}),
    ('T-105', 'Create authentication API', 'karthik', 'completed', 'high', -8, 'Backend', {}),
    ('T-114', 'Implement login validation', 'karthik', 'completed', 'high', -6, 'Backend', {}),
    ('T-116', 'Add audit log events', 'karthik', 'completed', 'medium', -3, 'Backend', {}),
    ('T-117', 'Improve API error handling', 'karthik', 'in_progress', 'medium', 4, 'Backend', {}),
    ('T-118', 'Optimize dashboard queries', 'karthik', 'todo', 'low', 9, 'Database', {}),
    ('T-109', 'Parent SMS gateway', 'sneha', 'in_progress', 'medium', 3, 'Backend', {}),
    ('T-119', 'Design attendance database', 'sneha', 'completed', 'medium', -12, 'Database', {}),
    ('T-120', 'Write API integration tests', 'sneha', 'completed', 'low', -4, 'Testing', {'returned': 'Cover the late-marking rules too.'}),
    ('T-121', 'Verify timezone handling', 'sneha', 'in_review', 'medium', 2, 'Testing', {}),
    ('T-122', 'Add CSV export', 'sneha', 'todo', 'low', 8, 'Backend', {}),
    ('T-111', 'Attendance report as PDF', 'arjun', 'in_progress', 'low', 4, 'Frontend', {}),
    ('T-123', 'Polish mobile navigation', 'arjun', 'in_progress', 'medium', 5, 'Frontend', {}),
    ('T-124', 'Build student dashboard layout', 'arjun', 'completed', 'medium', -9, 'Frontend', {}),
    ('T-125', 'Add loading skeletons', 'arjun', 'completed', 'low', -2, 'Frontend', {}),
    ('T-126', 'Prepare sprint demo notes', 'arjun', 'todo', 'low', 6, 'Docs', {}),
    ('T-127', 'Write release checklist', 'arjun', 'todo', 'medium', 11, 'DevOps', {}),
]

GENERIC_TITLES = [
    'Set up the repository', 'Design the database', 'Login screen', 'Role-based access', 'Search page', 'List and filter screen',
    'Details page', 'Create and edit form', 'Email notifications', 'Admin dashboard', 'Reports page', 'CSV export',
    'API error handling', 'Unit tests for the API', 'Mobile layout', 'Loading and empty states', 'User guide',
    'Deployment script', 'Audit log', 'Accessibility check', 'Performance tuning', 'Release checklist', 'Demo preparation',
    'Bug fixes from testing', 'Settings page', 'Data import',
]
GENERIC_TAGS = ['DevOps', 'Database', 'Frontend', 'Backend', 'Frontend', 'Frontend', 'Frontend', 'Frontend', 'Backend', 'Frontend',
                'Frontend', 'Backend', 'Backend', 'Testing', 'Frontend', 'Frontend', 'Docs', 'DevOps', 'Backend', 'Testing',
                'Backend', 'DevOps', 'Docs', 'Testing', 'Frontend', 'Database']


class Command(BaseCommand):
    help = 'Fill the database with Build Lab demo users, projects, sprints and tasks.'

    def add_arguments(self, parser):
        parser.add_argument('--reset', action='store_true', help='Delete existing Build Lab data first (keeps superusers).')
        parser.add_argument('--password', default='buildlab123', help='Password for every demo account.')
        parser.add_argument('--no-tasks', action='store_true', help='Create users and projects only: no sprints or tasks.')

    @transaction.atomic
    def handle(self, *args, reset=False, password='buildlab123', no_tasks=False, **options):
        if reset:
            Task.objects.all().delete()
            Sprint.objects.all().delete()
            User.objects.filter(is_superuser=False).delete()
            Project.objects.all().delete()
            Team.objects.all().delete()
        elif Project.objects.exists():
            self.stdout.write(self.style.WARNING('Demo data is already there. Run with --reset to start again.'))
            return

        self.password = password
        self.now = timezone.now()
        self.today = timezone.localdate()

        admin = self.user(ADMIN[0], ADMIN[1], Role.ADMIN, ADMIN[2], ADMIN[3])
        projects = {}
        for pid, name, team, (m_user, m_name, m_color), color, desc, _, _ in PROJECTS:
            mentor = self.user(m_user, m_name, Role.MENTOR, 'Mentor', m_color)
            team_row = Team.objects.create(id=pid, name=team, mentor=mentor)
            projects[pid] = Project.objects.create(id=pid, name=name, team=team_row, color=color, description=desc)

        students = {}
        for username, name, title, color, roll, phone in ATTENDANCE_STUDENTS:
            students[username] = self.user(username, name, Role.STUDENT, title, color, team=projects['attendance'].team, roll_no=roll, phone=phone)
        names = iter(OTHER_NAMES)
        others = {}
        for team, n in OTHER_TEAMS:
            for i in range(n):
                full = next(names)
                username = full.split()[0].lower() + '.' + team[:3]
                others.setdefault(team, []).append(
                    self.user(username, full, Role.STUDENT, 'Frontend' if i % 2 else 'Backend', (i % 6) + 1, team=projects[team].team))

        if no_tasks:
            self.stdout.write(self.style.SUCCESS(
                f'Created {User.objects.count()} users and {Project.objects.count()} projects, with no sprints or tasks. '
                f'Every demo password is "{password}".'))
            return

        sprints = {}
        for code, name, goal, start, end, state in SPRINTS:
            sprints[code] = Sprint.objects.create(id=code, project=projects['attendance'], name=name, goal=goal,
                                                  start_date=self.day(start), end_date=self.day(end), status=state)

        mentor = projects['attendance'].team.mentor
        for tid, title, who, status, priority, due, tag, extra in ATTENDANCE_TASKS:
            sprint = sprints['S-03'] if due < -9 else sprints['S-05'] if status == 'todo' and due > 5 else sprints['S-04']
            self.task(tid, projects['attendance'], sprint, title, students[who], status, priority, due, tag, mentor,
                      description=extra.get('description', ''), returned=extra.get('returned'), blocked=extra.get('blocked'))

        # Other projects: tasks that match their numbers on the Overview page.
        for pid, *_rest in PROJECTS[1:]:
            counts, sent_back = _rest[-2], _rest[-1]
            project = projects[pid]
            team = cycle(others[pid])
            titles = iter(zip(GENERIC_TITLES, GENERIC_TAGS))
            returns_left = sent_back
            for status in [Status.COMPLETED, Status.IN_REVIEW, Status.IN_PROGRESS, Status.BLOCKED, Status.TODO]:
                for i in range(counts[status]):
                    title, tag = next(titles)
                    due = -20 + 2 * i if status == Status.COMPLETED else 1 + 3 * i if status == Status.TODO else -2 + 2 * i
                    returned = 'Please address the review comments.' if returns_left and status in (Status.COMPLETED, Status.IN_REVIEW) else None
                    returns_left -= bool(returned)
                    self.task(None, project, None, title, next(team), status, 'medium' if i % 3 else 'high', due, tag, project.team.mentor,
                              returned=returned, blocked='Waiting for access to the college server.' if status == Status.BLOCKED else None)

        self.stdout.write(self.style.SUCCESS(
            f'Created {User.objects.count()} users, {Project.objects.count()} projects, {Sprint.objects.count()} sprints, '
            f'{Task.objects.count()} tasks. Every demo password is "{password}".\n'
            f'Try: meera (admin), rahul (mentor), ananya (student).'))

    # ---------------------------------------------------------------- helpers

    def day(self, n):
        return self.today + timedelta(days=n)

    def user(self, username, name, role, title, color, **extra):
        first, _, last = name.partition(' ')
        user = User(username=username, first_name=first, last_name=last, role=role, title=title, avatar_color=color,
                    email=f'{username.replace(".", "_")}@college.edu.in', **extra)
        user.set_password(self.password)
        user.save()
        return user

    def task(self, tid, project, sprint, title, student, status, priority, due, tag, mentor, description='', returned=None, blocked=None):
        """Create a task with a believable history: created, then each step up to its status."""
        created = self.now - timedelta(days=max(14, 10 - min(due, 0)), hours=3)
        task = Task(project=project, sprint=sprint, title=title, description=description, status=status, priority=priority,
                    assignee=student, due_date=self.day(due), tag=tag, created_by=mentor, created_at=created)
        if tid:
            task.id = tid
        task.blocked_reason = blocked or ''
        task.save()

        events = [dict(by=mentor, type=TaskEvent.Type.CREATED, to_value=Status.TODO),
                  dict(by=mentor, type=TaskEvent.Type.ASSIGNED, to_value=student.username)]
        target = Status.IN_PROGRESS if status == Status.BLOCKED else status
        steps = FLOW[:FLOW.index(target) + 1]
        for a, b in zip(steps, steps[1:]):
            events.append(dict(by=mentor if b == Status.COMPLETED else student, type=TaskEvent.Type.STATUS, from_value=a, to_value=b))
            if returned and a == Status.IN_PROGRESS and b == Status.IN_REVIEW:
                # Reviewed once and sent back with feedback, then (if it moved on) resubmitted.
                events.append(dict(by=mentor, type=TaskEvent.Type.STATUS, from_value=Status.IN_REVIEW, to_value=Status.IN_PROGRESS, note=returned))
                events.append(dict(by=student, type=TaskEvent.Type.STATUS, from_value=Status.IN_PROGRESS, to_value=Status.IN_REVIEW))
        if returned and status == Status.IN_PROGRESS:
            # Still waiting for the student to fix it: the feedback is open.
            events.append(dict(by=student, type=TaskEvent.Type.STATUS, from_value=Status.IN_PROGRESS, to_value=Status.IN_REVIEW))
            events.append(dict(by=mentor, type=TaskEvent.Type.STATUS, from_value=Status.IN_REVIEW, to_value=Status.IN_PROGRESS, note=returned))
        if status == Status.BLOCKED:
            events.append(dict(by=student, type=TaskEvent.Type.STATUS, from_value=Status.IN_PROGRESS, to_value=Status.BLOCKED, note=blocked))

        # Spread the events between creation and now (or the due date for finished work).
        end = min(self.now, timezone.make_aware(timezone.datetime.combine(self.day(due), timezone.datetime.min.time()))) \
            if status == Status.COMPLETED else self.now - timedelta(hours=2)
        end = max(end, created + timedelta(hours=len(events)))
        gap = (end - created) / len(events)
        submission = None
        for i, e in enumerate(events):
            at = created + gap * i
            TaskEvent.objects.create(task=task, at=at, **e)
            # The Day 6 records that go with each history line.
            if e['type'] == TaskEvent.Type.ASSIGNED:
                TaskAssignment.objects.create(task=task, student=student, assigned_by=mentor, assigned_at=at)
            elif e['type'] == TaskEvent.Type.STATUS and e['to_value'] == Status.IN_REVIEW:
                submission = TaskSubmission.objects.create(task=task, student=student, attempt=task.submissions.count() + 1, submitted_at=at)
            elif e['type'] == TaskEvent.Type.STATUS and e['from_value'] == Status.IN_REVIEW and submission:
                decision = Review.Decision.APPROVED if e['to_value'] == Status.COMPLETED else Review.Decision.RETURNED
                Review.objects.create(submission=submission, reviewer=mentor, decision=decision, feedback=e.get('note', ''), reviewed_at=at)
                submission = None
        if status == Status.IN_REVIEW:
            Task.objects.filter(pk=task.pk).update(submitted_at=created + gap * (len(events) - 1))
        return task
