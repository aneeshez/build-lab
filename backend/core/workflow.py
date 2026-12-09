
from rest_framework.exceptions import PermissionDenied, ValidationError

from .models import Project, Role, Sprint, Status, Task


def is_admin(user):
    return user.role == Role.ADMIN


def is_mentor_of(user, project):
    return (
        user.role == Role.MENTOR
        and project.team.mentor_id == user.pk
    )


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


def actor_role(user, task):
    """Return mentor, student, admin or None."""
    if is_admin(user):
        return "admin"

    if is_mentor_of(user, task.project):
        return "mentor"

    if user.role == Role.STUDENT and task.assignee_id == user.pk:
        return "student"

    return None


# Each transition maps to the roles allowed to perform it.
# "student" means the student the task is assigned to; "mentor" means the mentor of the task's team.
TRANSITIONS = {
    (Status.TODO, Status.IN_PROGRESS): {"student", "mentor"},
    (Status.IN_PROGRESS, Status.IN_REVIEW): {"student"},
    (Status.IN_REVIEW, Status.COMPLETED): {"mentor"},
    (Status.IN_REVIEW, Status.IN_PROGRESS): {"mentor"},
    (Status.TODO, Status.BLOCKED): {"student", "mentor"},
    (Status.IN_PROGRESS, Status.BLOCKED): {"student", "mentor"},
    (Status.IN_REVIEW, Status.BLOCKED): {"student", "mentor"},
    (Status.BLOCKED, Status.IN_PROGRESS): {"student", "mentor"},
    (Status.COMPLETED, Status.IN_PROGRESS): {"mentor"},
}


# Statuses a new task may start in (no skipping straight to review or completed).
START_STATUSES = {Status.TODO, Status.IN_PROGRESS, Status.BLOCKED}

# What to tell someone who may not make a move, by who is allowed to make it.
ONLY_MENTOR = {
    (Status.IN_REVIEW, Status.COMPLETED): "Only the mentor can approve work in review.",
    (Status.IN_REVIEW, Status.IN_PROGRESS): "Only the mentor can return work with feedback.",
    (Status.COMPLETED, Status.IN_PROGRESS): "Only the mentor can reopen a completed task.",
}


def _not_allowed_message(role, transition):
    if role == "admin":
        return "Admins can view tasks but not change them."
    if role is None:
        return "Only the assigned student or the team's mentor can change this task."
    if transition in ONLY_MENTOR:
        return ONLY_MENTOR[transition]
    if transition == (Status.IN_PROGRESS, Status.IN_REVIEW):
        return "Only the student this task is assigned to can submit it for review."
    return "You can't make this change to the task."


def check_transition(user, task, new_status, *, feedback="", reason=""):
    """Check whether the user can perform a task status transition."""

    old_status = task.status

    if new_status not in Status.values:
        raise ValidationError({
            "status": [f'"{new_status}" is not a task status.']
        })

    if new_status == old_status:
        return

    transition = (old_status, new_status)

    # Check whether this transition exists.
    if transition not in TRANSITIONS:
        old_label = Status(old_status).label
        new_label = Status(new_status).label

        raise ValidationError({
            "status": [
                f"Can't move a task from {old_label} to {new_label}."
            ]
        })

    role = actor_role(user, task)

    # Check whether this user can perform the transition.
    if role not in TRANSITIONS[transition]:
        raise PermissionDenied(_not_allowed_message(role, transition))

    # A task must have an assignee before submission.
    if new_status == Status.IN_REVIEW and not task.assignee_id:
        raise ValidationError({
            "status": ["Assign the task to a student before submitting for review."]
        })

    # Mentor must provide feedback when returning work.
    if transition == (Status.IN_REVIEW, Status.IN_PROGRESS):
        if not feedback.strip():
            raise ValidationError({
                "feedback": ["Write feedback for the student: what needs fixing?"]
            })

    # Blocking requires a reason.
    if new_status == Status.BLOCKED:
        if not (reason or task.blocked_reason or "").strip():
            raise ValidationError({
                "blockedReason": ["Say what is blocking the task."]
            })
