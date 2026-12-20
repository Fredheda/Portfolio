from blog.cache import ResponseCache


class Clock:
    def __init__(self):
        self.now = 0.0

    def __call__(self):
        return self.now


def test_the_oldest_entry_is_evicted_at_the_size_limit():
    cache = ResponseCache(max_entries=2, clock=Clock())
    cache.put("a", 1, None)
    cache.put("b", 2, None)
    cache.put("c", 3, None)
    assert cache.get("a") == (None, False)
    assert cache.get("b")[0] is not None and cache.get("c")[0] is not None
