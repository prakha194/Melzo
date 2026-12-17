package com.music.spotui.data

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.music.spotui.di.Graph
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/**
 * Settings > Storage: what the app keeps in its cache folder, shown and emptied there. The media
 * cache (Canvas videos, [com.music.spotui.di.SongPlayer.mediaCache]), the AutoMix analyses and
 * Glide's covers; downloads are counted apart ([com.music.spotui.data.offline.OfflineStore]) and
 * never cleared from here.
 */
object AppStorage {
    private const val PREFS = "myspoti_prefs"
    private const val KEY_MEDIA_MB = "media_cache_mb"
    private const val MEDIA_DEFAULT_MB = 256

    /**
     * The sizes offered for the media cache, in MB. 256 MB unless chosen: it holds the songs the
     * extensions stream (the next one read whole ahead), and a lossless song is 30 to 40 MB.
     */
    /** Canvas clips, covers and images. Songs have their own cache, see [SONG_CACHE_CHOICES]. */
    val MEDIA_CACHE_CHOICES = listOf(64, 256, 512, 1024)

    /** The song cache's sizes, in MB; 0 is unlimited. */
    val SONG_CACHE_CHOICES = listOf(1024, 3072, 5120, 0)

    /** The song cache's size as chosen, in MB (0: unlimited). */
    var songCacheMb by mutableStateOf(
        Graph.app.getSharedPreferences(PREFS, 0).getInt("song_cache_mb", 3072).takeIf { it in SONG_CACHE_CHOICES } ?: 3072)
        private set

    fun chooseSongCacheMb(mb: Int) {
        songCacheMb = mb
        Graph.app.getSharedPreferences(PREFS, 0).edit().putInt("song_cache_mb", mb).apply()
    }

    /** True once the song cache reached its limit and stopped keeping songs. */
    var songCacheFull by mutableStateOf(false)

    /** Bytes the song cache takes, and its limit. */
    fun songCacheBytes(context: android.content.Context): Long =
        runCatching { size(File(context.cacheDir, "songs")) }.getOrDefault(0L)

    fun songCacheLimit(): Long = if (songCacheMb <= 0) 512L * 1024 * 1024 * 1024 else songCacheMb * 1024L * 1024

    /** The media cache's size as chosen, in MB (Compose state). */
    var mediaCacheMb by mutableStateOf(
        Graph.app.getSharedPreferences(PREFS, 0).getInt(KEY_MEDIA_MB, MEDIA_DEFAULT_MB).takeIf { it in MEDIA_CACHE_CHOICES } ?: MEDIA_DEFAULT_MB)
        private set

    /** The size the open cache was given (null before its first use): the cache is sized once, so a change applies at the next start. */
    var mediaCacheMbOpen by mutableStateOf<Int?>(null)
        private set

    fun chooseMediaCacheMb(mb: Int) {
        mediaCacheMb = mb
        Graph.app.getSharedPreferences(PREFS, 0).edit().putInt(KEY_MEDIA_MB, mb).apply()
    }

    /** The media cache's limit in bytes, read once when the cache is opened. */
    fun mediaCacheLimit(): Long = mediaCacheMb.also { mediaCacheMbOpen = it } * 1024L * 1024

    /** True when the chosen network policy allows filling the cache right now. */
    fun cacheAllowedNow(): Boolean {
        val cm = Graph.app.getSystemService(android.content.Context.CONNECTIVITY_SERVICE) as? android.net.ConnectivityManager
            ?: return true
        val caps = runCatching { cm.getNetworkCapabilities(cm.activeNetwork) }.getOrNull() ?: return true
        val wifi = caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI) ||
            caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_ETHERNET)
        return when (cacheNetwork) {
            "wifi" -> wifi
            "mobile" -> !wifi
            else -> true
        }
    }

    /** Which networks the cache may fill on: "both" (the default), "wifi" or "mobile". */
    var cacheNetwork: String
        get() = Graph.app.getSharedPreferences(PREFS, 0).getString("cache_network", "both") ?: "both"
        set(value) = Graph.app.getSharedPreferences(PREFS, 0).edit().putString("cache_network", value).apply()

    /** What each part takes, in bytes. */
    class Usage(val media: Long, val automix: Long, val images: Long) {
        val caches get() = media + automix + images
    }

    suspend fun usage(context: Context): Usage = withContext(Dispatchers.IO) {
        Usage(
            media = size(File(context.cacheDir, "media")),
            automix = runCatching { com.music.spotui.automix.AutoMix.cacheBytes() }.getOrDefault(0L),
            images = size(File(context.cacheDir, com.bumptech.glide.load.engine.cache.DiskCache.Factory.DEFAULT_DISK_CACHE_DIR)),
        )
    }

    /** Empties the three caches; downloads are kept. The covers in memory are dropped too, on the main thread. */
    @androidx.annotation.OptIn(androidx.media3.common.util.UnstableApi::class)
    suspend fun clearCaches(context: Context) {
        withContext(Dispatchers.IO) {
            // Through the cache itself: it keeps an index of its files (a video playing finishes from its buffer).
            runCatching {
                val media = com.music.spotui.di.SongPlayer.mediaCache(context.applicationContext)
                media.keys.toList().forEach { runCatching { media.removeResource(it) } }
            }
            runCatching { com.music.spotui.automix.AutoMix.clearCache() }
            runCatching { com.bumptech.glide.Glide.get(context).clearDiskCache() }
        }
        withContext(Dispatchers.Main) { runCatching { com.bumptech.glide.Glide.get(context).clearMemory() } }
    }

    private fun size(dir: File): Long = runCatching { dir.walk().filter { it.isFile }.sumOf { it.length() } }.getOrDefault(0L)
}
