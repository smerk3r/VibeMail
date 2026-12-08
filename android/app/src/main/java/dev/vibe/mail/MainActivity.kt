package dev.vibe.mail

import android.app.Activity
import android.os.Bundle
import android.graphics.Color
import android.view.Gravity
import android.widget.LinearLayout
import android.widget.TextView

class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(32, 32, 32, 32)
            setBackgroundColor(Color.rgb(246, 247, 251))
        }
        val title = TextView(this).apply {
            text = "VibeMail"
            textSize = 30f
            setTextColor(Color.rgb(72, 54, 140))
            gravity = Gravity.CENTER
        }
        val subtitle = TextView(this).apply {
            text = "Your email, in one place. Android preview."
            textSize = 15f
            setTextColor(Color.DKGRAY)
            gravity = Gravity.CENTER
            setPadding(0, 12, 0, 0)
        }
        root.addView(title)
        root.addView(subtitle)
        setContentView(root)
    }
}
