"""
Who may see and change what. The React app follows the same rules
(frontend/src/config/permissions.js and workflow.js), but this file is the real gate.

    Admin    sees everything, assigns mentors, manages users. Does not change tasks.
    Mentor   works on the projects where they are the mentor: tasks, sprints, review.
    Student  sees their team's project and sprints, and only the tasks assigned to them.
             They move their own tasks: start, submit for review, block, unblock.
"""
from rest_framework.exceptions import PermissionDenied, ValidationError

from .models import Project, Role, Sprint, Status, Task

# (from, to) status moves a student may make on their own task.
STUDENT_MOVES = {
    (Status.TODO, Status.IN_PROGRESS),        # Start
    (Status.IN_PROGRESS, Status.IN_REVIEW),   # Submit (or resubmit) for review
    (Status.TODO, Status.BLOCKED),            # Block, with a reason
    (Status.IN_PROGRESS, Status.BLOCKED),
    (Status.BLOCKED, Status.IN_PROGRESS),     # Unblock
}


def is_admin(user):
    return user.role == Role.ADMIN


def is_mentor_of(user, project):
    return user.role == Role.MENTOR and project.team.mentor_id == user.pk


def visible_projects(user):
    if user.role == Role.ADMIN:
        return Project.objects.all()
    if user.role == Role.MENTOR:
        return Project.objects.filter(team__mentor=user)
    return Project.objects.filter(team_id=user.team_id)


def visible_sprints(user):
    return Sprint.objects.filter(project__in=visible_projects(user))


def visible_tasks(user):
    if user.role == Role.ADMIN:
        return Task.objects.all()
    if user.role == Role.MENTOR:
        return Task.objects.filter(project__team__mentor=user)
    return Task.objects.filter(assignee=user)


def status_change_error(user, task, new_status):
    """None if the user may move the task to new_status, else a message saying why not."""
    old = task.status
    if new_status == old:
        return None
    if new_status not in Status.values:
        return f'"{new_status}" is not a task status.'
    if is_mentor_of(user, task.project):
        return None  # mentors may set any status (returning work also needs feedback: checked in views)
    if user.role == Role.STUDENT and task.assignee_id == user.pk:
        if (old, new_status) not in STUDENT_MOVES:
            return f"Students can't move a task from {Status(old).label} to {Status(new_status).label}. Your mentor approves work in review."
        return None
    return "You can't change this task."


# ---------------------------------------------------------------------------------------------
# Day 6 interface from docs/day6-plan.md (Contract 3). views.py calls these two functions.
# TEMPORARY versions that keep today's rules; Rintu replaces them with the full transition table.
# ---------------------------------------------------------------------------------------------

def actor_role(user, task):
    """"mentor", "student" (the assigned student), "admin" or None."""
    if is_admin(user):
        return 'admin'
    if is_mentor_of(user, task.project):
        return 'mentor'
    if user.role == Role.STUDENT and task.assignee_id == user.pk:
        return 'student'
    return None


def check_transition(user, task, new_status, *, feedback='', reason=''):
    """Raise PermissionDenied (403) or ValidationError (400) if the user may not move the task to new_status."""
    if new_status == task.status:
        return
    if new_status not in Status.values:
        raise ValidationError({'status': [f'"{new_status}" is not a task status.']})
    problem = status_change_error(user, task, new_status)
    if problem:
        raise PermissionDenied(problem)
    if task.status == Status.IN_REVIEW and new_status == Status.IN_PROGRESS and not feedback.strip():
        raise ValidationError({'feedback': ['Write feedback for the student: what needs fixing?']})
    if new_status == Status.BLOCKED and not (reason or task.blocked_reason or '').strip():
        raise ValidationError({'blockedReason': ['Say what is blocking the task.']})
