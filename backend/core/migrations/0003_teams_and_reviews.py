"""
Day 6: Team becomes its own table, and assignments, submissions and reviews get their own records.

Existing data is kept:
  - every Project gets a Team with the same id, name (old team_name) and mentor;
  - students keep their team (team id = project id);
  - assignments, submissions and reviews are rebuilt from each task's history (TaskEvent).
"""
import django.db.models.deletion
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models


def create_teams(apps, schema_editor):
    Project = apps.get_model('core', 'Project')
    Team = apps.get_model('core', 'Team')
    for p in Project.objects.all():
        Team.objects.create(id=p.id, name=p.team_name or p.name, mentor_id=p.mentor_id)
        p.team_id = p.id
        p.save(update_fields=['team'])


def backfill_reviews(apps, schema_editor):
    Task = apps.get_model('core', 'Task')
    TaskEvent = apps.get_model('core', 'TaskEvent')
    TaskAssignment = apps.get_model('core', 'TaskAssignment')
    TaskSubmission = apps.get_model('core', 'TaskSubmission')
    Review = apps.get_model('core', 'Review')
    User = apps.get_model('core', 'User')
    usernames = dict(User.objects.values_list('username', 'id'))

    for task in Task.objects.all():
        open_submission = None
        attempt = 0
        for e in TaskEvent.objects.filter(task=task).order_by('at', 'id'):
            if e.type == 'assigned':
                TaskAssignment.objects.create(task=task, student_id=usernames.get(e.to_value), assigned_by_id=e.by_id, assigned_at=e.at)
            elif e.type == 'status' and e.to_value == 'in_review':
                attempt += 1
                open_submission = TaskSubmission.objects.create(task=task, student_id=e.by_id, attempt=attempt, submitted_at=e.at)
            elif e.type == 'status' and e.from_value == 'in_review' and open_submission:
                decision = 'approved' if e.to_value == 'completed' else 'returned'
                Review.objects.create(submission=open_submission, reviewer_id=e.by_id, decision=decision, feedback=e.note, reviewed_at=e.at)
                open_submission = None


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0002_code_counter'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        # 1. Team
        migrations.CreateModel(
            name='Team',
            fields=[
                ('id', models.SlugField(help_text='Same as the project id, e.g. "attendance"', primary_key=True, serialize=False)),
                ('name', models.CharField(max_length=60)),
                ('mentor', models.ForeignKey(blank=True, limit_choices_to={'role': 'mentor'}, null=True,
                                             on_delete=django.db.models.deletion.SET_NULL, related_name='mentored_teams',
                                             to=settings.AUTH_USER_MODEL)),
            ],
            options={'ordering': ['name']},
        ),
        migrations.AddField(
            model_name='project',
            name='team',
            field=models.OneToOneField(null=True, on_delete=django.db.models.deletion.PROTECT, related_name='project', to='core.team'),
        ),
        migrations.RunPython(create_teams, migrations.RunPython.noop),
        migrations.AlterField(
            model_name='project',
            name='team',
            field=models.OneToOneField(on_delete=django.db.models.deletion.PROTECT, related_name='project', to='core.team'),
        ),
        # 2. Students point at their Team (same ids as before, so the data stays valid)
        migrations.AlterField(
            model_name='user',
            name='team',
            field=models.ForeignKey(blank=True, help_text='Students only: the team they belong to', null=True,
                                    on_delete=django.db.models.deletion.SET_NULL, related_name='students', to='core.team'),
        ),
        # 3. Mentor and team name now live on Team
        migrations.RemoveField(model_name='project', name='mentor'),
        migrations.RemoveField(model_name='project', name='team_name'),
        # 4. Assignment, submission and review records
        migrations.CreateModel(
            name='TaskAssignment',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('assigned_at', models.DateTimeField(default=django.utils.timezone.now)),
                ('note', models.CharField(blank=True, max_length=300)),
                ('assigned_by', models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='+', to=settings.AUTH_USER_MODEL)),
                ('student', models.ForeignKey(blank=True, help_text='Empty = the task was unassigned', null=True,
                                              on_delete=django.db.models.deletion.SET_NULL, related_name='assignments', to=settings.AUTH_USER_MODEL)),
                ('task', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='assignments', to='core.task')),
            ],
            options={'ordering': ['assigned_at', 'id']},
        ),
        migrations.CreateModel(
            name='TaskSubmission',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('attempt', models.PositiveSmallIntegerField()),
                ('note', models.TextField(blank=True)),
                ('link', models.URLField(blank=True, help_text='Optional: pull request, demo or document')),
                ('submitted_at', models.DateTimeField(default=django.utils.timezone.now)),
                ('student', models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='submissions', to=settings.AUTH_USER_MODEL)),
                ('task', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='submissions', to='core.task')),
            ],
            options={
                'ordering': ['attempt'],
                'constraints': [models.UniqueConstraint(fields=('task', 'attempt'), name='one_attempt_number_per_task')],
            },
        ),
        migrations.CreateModel(
            name='Review',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('decision', models.CharField(choices=[('approved', 'Approved'), ('returned', 'Returned')], max_length=10)),
                ('feedback', models.TextField(blank=True)),
                ('reviewed_at', models.DateTimeField(default=django.utils.timezone.now)),
                ('reviewer', models.ForeignKey(null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='reviews', to=settings.AUTH_USER_MODEL)),
                ('submission', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='review', to='core.tasksubmission')),
            ],
        ),
        migrations.RunPython(backfill_reviews, migrations.RunPython.noop),
    ]
