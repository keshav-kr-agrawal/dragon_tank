"""Request limits. Every AI answer costs money, so one visitor must not be able to use up the budget.

With Supabase the counts are shared by all copies of the server. Without it each copy counts for itself.
"""
import ipaddress
import logging
import threading
import time
from typing import Any, Dict, List, Optional, Tuple

logger = logging.getLogger("dragon-tank-engine")

Rule = Tuple[str, int, int]  # what is counted, how many are allowed, in how many seconds


class Limiter:
    def __init__(self, database: Optional[Any] = None):
        self.database = database
        self._retry_database_at = 0.0
        self._counts: Dict[Tuple[str, int], int] = {}
        self._lock = threading.Lock()

    def hit(self, rules: List[Rule]) -> Optional[int]:
        """Count one request. Returns the position of the rule that refuses it, or None if it may go on.

        Put the narrowest rule first: a visitor who is refused then never uses up what everyone shares.
        """
        if self.database and time.time() >= self._retry_database_at:
            try:
                refused = self.database.rpc("hit_limits", {
                    "p_keys": [r[0] for r in rules], "p_limits": [r[1] for r in rules], "p_seconds": [r[2] for r in rules],
                }).execute().data
                return None if refused is None else int(refused)
            except Exception as e:
                self._retry_database_at = time.time() + 30
                logger.warning(f"Shared limits are not available, counting on this server only: {type(e).__name__}: {e}")
        return self._hit_memory(rules)

    def _hit_memory(self, rules: List[Rule]) -> Optional[int]:
        now = time.time()
        with self._lock:
            if len(self._counts) > 20_000:
                self._counts = {k: v for k, v in self._counts.items() if k[1] > now}
            for position, (key, allowed, seconds) in enumerate(rules):
                window = (key, int(now // seconds + 1) * seconds)
                self._counts[window] = self._counts.get(window, 0) + 1
                if self._counts[window] > allowed:
                    return position
        return None


def visitor_network(forwarded_for: str, peer: str, public_proxies: int = 0) -> Optional[str]:
    """The visitor's internet address, or None if we only see our own servers.

    A visitor can write anything into X-Forwarded-For, but proxies add what they saw at the END of it.
    So we read from the end and skip our own private addresses.
    """
    seen = []
    for part in [*forwarded_for.split(","), *([] if forwarded_for.strip() else [peer])]:
        try:
            address = ipaddress.ip_address(part.strip())
        except ValueError:
            seen.append(None)
            continue
        if address.version == 6 and address.ipv4_mapped:
            address = address.ipv4_mapped
        if not (address.is_private or address.is_loopback):
            seen.append(address)
    if len(seen) <= public_proxies:
        return None
    address = seen[-1 - public_proxies]
    if address is None:
        return None
    # One home or phone gets a whole IPv6 block, so the block is what counts
    return str(ipaddress.ip_network(f"{address}/64", strict=False)) if address.version == 6 else str(address)
