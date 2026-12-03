package com.music.spotui.di

/**
 * What the local player does when a song an extension streams fails: asked once more (the answer
 * kept may be stale), then moved past, but never through more than [MAX_SKIPS] songs in a row: a
 * source that is down would otherwise chain through the whole queue, silently.
 */
class StreamErrors(private val maxSkips: Int = MAX_SKIPS) {
    enum class Step { RETRY, SKIP, STOP }

    private val retried = HashSet<String>()
    private var skips = 0

    /** True the first time a stream failure of [uri] is told: it is then asked again; false when it already was. */
    fun alreadyRetried(uri: String): Boolean = !retried.add(uri)

    /**
     * A song failed: [uri] is its address, [hasNext] whether the queue goes on after it, and
     * [keepGoing] whether a missing song must never stop the queue. A source that simply does not
     * have a song (no extension had it, and Spotify cannot play it now) is a gap in the list, not a
     * reason to stop: the next song is tried, however many gaps there are in a row.
     */
    fun failed(uri: String, hasNext: Boolean, keepGoing: Boolean = false): Step = when {
        retried.add(uri) -> Step.RETRY
        hasNext && (keepGoing || skips < maxSkips) -> { skips++; Step.SKIP }
        else -> Step.STOP
    }

    /** A song played: the failures before it are forgotten. */
    fun played() { skips = 0; retried.clear() }

    companion object { const val MAX_SKIPS = 2 }
}
