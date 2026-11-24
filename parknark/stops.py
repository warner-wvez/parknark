"""The one error a run raises when a check fails. The run stops and publishes nothing."""


class RunStopped(Exception):
    pass
