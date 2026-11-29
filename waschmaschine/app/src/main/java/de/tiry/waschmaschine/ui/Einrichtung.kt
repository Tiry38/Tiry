package de.tiry.waschmaschine.ui

import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import de.tiry.waschmaschine.logik.Status

/** Zustand der Einrichtung – von der Activity gesteuert. */
data class EinrichtungsStand(
    val schritt: Int = 1,
    val laeuft: Boolean = false,
    val meldung: String? = null,
    val fehler: String? = null,
)

/** Einmalige Anmeldung im eingebetteten Browser; fängt den Rücksprung hcauth://… ab. */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun Anmeldung(adresse: String, abbrechen: () -> Unit, rueckgabe: (String) -> Unit) {
    Column(Modifier.fillMaxSize().background(Farbe.Grund).windowInsetsPadding(WindowInsets.safeDrawing)) {
        Row(Modifier.padding(start = 8.dp, top = 6.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            SymbolTaste(Symbol.ZURUECK, "Abbrechen", onClick = abbrechen)
            Text("Einmalig anmelden", style = Schrift.Wert, modifier = Modifier.padding(start = 4.dp))
        }
        AndroidView(factory = { c ->
            WebView(c).apply {
                settings.javaScriptEnabled = true; settings.domStorageEnabled = true
                var fertig = false
                fun pruefe(url: String?): Boolean {
                    if (url != null && url.startsWith("hcauth:")) { if (!fertig) { fertig = true; rueckgabe(url) }; return true }
                    return false
                }
                webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = pruefe(request.url.toString())
                    @Deprecated("alt") override fun shouldOverrideUrlLoading(view: WebView, url: String) = pruefe(url)
                    override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) { if (pruefe(url)) view.stopLoading() }
                }
                loadUrl(adresse)
            }
        }, modifier = Modifier.fillMaxSize())
    }
}
