"""
Build Lab data model (diagram and tables: docs/data-model.md).

    Team 1 ── 1 Project                 a team works on one project (same id, e.g. "attendance")
    Team * ── 1 User (mentor)           each team has one mentor; the admin assigns them
    User (student) * ── 1 Team          a student belongs to one team
    Project ──< Sprint, Project ──< Task, Task >── Sprint (optional)
    Task ──< TaskAssignment             every (re)assignment; the newest is the current one
    Task ──< TaskSubmission ── Review   each time a student submits, and the mentor's decision on it
    Task ──< TaskEvent                  the activity log shown on the task page

Tasks and sprints use readable codes as their primary key ("T-108", "S-04"),
so the same id appears in the URL, the API and the screen.
"""
from django.contrib.auth.models import AbstractUser, UserManager
from django.db import models
from django.utils import timezone


class Role(models.TextChoices):
    ADMIN = 'admin', 'Admin'
    MENTOR = 'mentor', 'Mentor'
    STUDENT = 'student', 'Student'


class Status(models.TextChoices):
    TODO = 'todo', 'To do'
    IN_PROGRESS = 'in_progress', 'In progress'
    IN_REVIEW = 'in_review', 'In review'
    COMPLETED = 'completed', 'Completed'
    BLOCKED = 'blocked', 'Blocked'


class Priority(models.TextChoices):
    HIGH = 'high', 'High'
    MEDIUM = 'medium', 'Medium'
    LOW = 'low', 'Low'


class BuildLabUserManager(UserManager):
    def create_superuser(self, username, email=None, password=None, **extra_fields):
        # `python manage.py createsuperuser` makes a Build Lab admin.
        extra_fields.setdefault('role', Role.ADMIN)
        return super().create_superuser(username, email, password, **extra_fields)


class User(AbstractUser):
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.STUDENT)
    title = models.CharField(max_length=60, blank=True, help_text='e.g. Frontend, Backend, Project coordinator')
    team = models.ForeignKey('Team', null=True, blank=True, on_delete=models.SET_NULL, related_name='students',
                             help_text='Students only: the team they belong to')
    avatar_color = models.PositiveSmallIntegerField(default=1, help_text='1-6, the avatar colours in the design')
    roll_no = models.CharField(max_length=20, blank=True)
    phone = models.CharField(max_length=20, blank=True)

    objects = BuildLabUserManager()

    def save(self, *args, **kwargs):
        # Build Lab admins can also use the Django admin site (/admin/); nobody else can.
        self.is_staff = self.is_superuser = self.role == Role.ADMIN
        super().save(*args, **kwargs)

    @property
    def name(self):
        return self.get_full_name() or self.username

    def __str__(self):
        return f'{self.name} ({self.role})'


class Team(models.Model):
    """A group of students with one mentor. Each team works on one project, with the same id."""

    id = models.SlugField(primary_key=True, help_text='Same as the project id, e.g. "attendance"')
    name = models.CharField(max_length=60)
    mentor = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='mentored_teams',
                               limit_choices_to={'role': Role.MENTOR})

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class Project(models.Model):
    id = models.SlugField(primary_key=True, help_text='Short id used in URLs, e.g. "attendance"')
    name = models.CharField(max_length=120)
    team = models.OneToOneField(Team, on_delete=models.PROTECT, related_name='project')
    description = models.TextField(blank=True)
    color = models.CharField(max_length=40, default='var(--accent)', help_text='Bar colour on the Overview page')

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class Sprint(models.Model):
    class State(models.TextChoices):
        PLANNED = 'planned', 'Planned'
        ACTIVE = 'active', 'Active'
        COMPLETED = 'completed', 'Completed'

    id = models.CharField(primary_key=True, max_length=12, editable=False)  # "S-04"
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='sprints')
    name = models.CharField(max_length=60)
    goal = models.CharField(max_length=200, blank=True)
    start_date = models.DateField()
    end_date = models.DateField()
    status = models.CharField(max_length=10, choices=State.choices, default=State.PLANNED)

    class Meta:
        ordering = ['-start_date']

    def save(self, *args, **kwargs):
        if not self.id:
            self.id = next_code(Sprint, 'S-', width=2)
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.id} {self.name}'


class Task(models.Model):
    id = models.CharField(primary_key=True, max_length=12, editable=False)  # "T-108"
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='tasks')
    sprint = models.ForeignKey(Sprint, null=True, blank=True, on_delete=models.SET_NULL, related_name='tasks')
    title = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.TODO)
    priority = models.CharField(max_length=6, choices=Priority.choices, default=Priority.MEDIUM)
    assignee = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='tasks')
    due_date = models.DateField(null=True, blank=True)
    tag = models.CharField(max_length=20, default='Frontend')
    blocked_reason = models.CharField(max_length=300, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name='+')
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def save(self, *args, **kwargs):
        if not self.id:
            self.id = next_code(Task, 'T-', width=3, start=100)
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.id} {self.title}'


class TaskAssignment(models.Model):
    """Who a task was given to, by whom and when. The newest row is the current assignment (also kept on Task.assignee)."""

    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name='assignments')
    student = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='assignments',
                                help_text='Empty = the task was unassigned')
    assigned_by = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name='+')
    assigned_at = models.DateTimeField(default=timezone.now)
    note = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ['assigned_at', 'id']


class TaskSubmission(models.Model):
    """One time a student sent the task for review. Attempts count up: 1, 2, …"""

    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name='submissions')
    student = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name='submissions')
    attempt = models.PositiveSmallIntegerField()
    note = models.TextField(blank=True)
    link = models.URLField(blank=True, help_text='Optional: pull request, demo or document')
    submitted_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['attempt']
        constraints = [models.UniqueConstraint(fields=['task', 'attempt'], name='one_attempt_number_per_task')]


class Review(models.Model):
    """The mentor's decision on one submission: approved, or returned with feedback."""

    class Decision(models.TextChoices):
        APPROVED = 'approved', 'Approved'
        RETURNED = 'returned', 'Returned'

    submission = models.OneToOneField(TaskSubmission, on_delete=models.CASCADE, related_name='review')
    reviewer = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name='reviews')
    decision = models.CharField(max_length=10, choices=Decision.choices)
    feedback = models.TextField(blank=True)
    reviewed_at = models.DateTimeField(default=timezone.now)


class TaskEvent(models.Model):
    """One line of a task's activity log. A mentor's feedback is the note on an in_review -> in_progress event."""

    class Type(models.TextChoices):
        CREATED = 'created'
        STATUS = 'status'
        ASSIGNED = 'assigned'
        EDITED = 'edited'

    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name='events')
    at = models.DateTimeField(default=timezone.now)
    by = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name='+')
    type = models.CharField(max_length=10, choices=Type.choices)
    from_value = models.CharField(max_length=40, blank=True)
    to_value = models.CharField(max_length=40, blank=True)
    note = models.TextField(blank=True)

    class Meta:
        ordering = ['at', 'id']


class CodeCounter(models.Model):
    """Remembers the last number used for each prefix ("T-", "S-"), so a deleted task's code is never given out again."""

    prefix = models.CharField(primary_key=True, max_length=4)
    last = models.PositiveIntegerField(default=0)


def next_code(model, prefix, width, start=0):
    """Next readable id, e.g. T-128 after T-127. Codes are never reused, even after a delete."""
    from django.db import transaction

    with transaction.atomic():
        counter, _ = CodeCounter.objects.select_for_update().get_or_create(prefix=prefix, defaults={'last': start})
        existing = [int(pk[len(prefix):]) for pk in model.objects.values_list('id', flat=True) if pk[len(prefix):].isdigit()]
        counter.last = max([counter.last, start] + existing) + 1
        counter.save()
        return f'{prefix}{counter.last:0{width}d}'
