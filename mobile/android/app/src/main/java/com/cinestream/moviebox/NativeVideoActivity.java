package com.cinestream.moviebox;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import androidx.annotation.NonNull;
import androidx.annotation.OptIn;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.PlayerView;
import java.util.HashMap;
import java.util.Map;

public class NativeVideoActivity extends AppCompatActivity {

    public static final String EXTRA_URL = "extra_url";
    public static final String EXTRA_TITLE = "extra_title";
    public static final String EXTRA_SUBTITLE = "extra_subtitle";
    public static final String EXTRA_REFERER = "extra_referer";
    public static final String EXTRA_USER_AGENT = "extra_user_agent";
    public static final String EXTRA_START_POS_MS = "extra_start_pos_ms";

    public static final String EXTRA_RESULT_POS_MS = "result_pos_ms";
    public static final String EXTRA_RESULT_DUR_MS = "result_dur_ms";
    public static final String EXTRA_RESULT_COMPLETED = "result_completed";
    public static final String EXTRA_RESULT_ERROR = "result_error";

    private ExoPlayer player;
    private PlayerView playerView;
    private ProgressBar loadingSpinner;
    private boolean hasPlaybackError = false;
    private boolean isCompleted = false;
    private long lastKnownPositionMs = 0L;
    private long lastKnownDurationMs = 0L;

    @OptIn(markerClass = UnstableApi.class)
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        window.setStatusBarColor(Color.BLACK);
        window.setNavigationBarColor(Color.BLACK);
        WindowCompat.setDecorFitsSystemWindows(window, false);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            controller.hide(WindowInsetsCompat.Type.systemBars());
        }

        String videoUrl = getIntent().getStringExtra(EXTRA_URL);
        String title = getIntent().getStringExtra(EXTRA_TITLE);
        String subtitle = getIntent().getStringExtra(EXTRA_SUBTITLE);
        String referer = getIntent().getStringExtra(EXTRA_REFERER);
        String userAgent = getIntent().getStringExtra(EXTRA_USER_AGENT);
        long startPosMs = getIntent().getLongExtra(EXTRA_START_POS_MS, 0L);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        root.setLayoutParams(new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        playerView = new PlayerView(this);
        playerView.setLayoutParams(new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));
        playerView.setKeepScreenOn(true);
        playerView.setUseController(true);
        playerView.setControllerShowTimeoutMs(3500);
        playerView.setShowRewindButton(true);
        playerView.setShowFastForwardButton(true);
        root.addView(playerView);

        loadingSpinner = new ProgressBar(this);
        FrameLayout.LayoutParams spinnerParams = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            Gravity.CENTER
        );
        loadingSpinner.setLayoutParams(spinnerParams);
        root.addView(loadingSpinner);

        // Top back + title bar
        LinearLayout topBar = new LinearLayout(this);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setPadding(32, 24, 32, 24);
        topBar.setBackgroundColor(Color.parseColor("#66000000"));
        FrameLayout.LayoutParams topParams = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            Gravity.TOP
        );
        topBar.setLayoutParams(topParams);

        ImageButton backBtn = new ImageButton(this);
        backBtn.setImageResource(android.R.drawable.ic_menu_revert);
        backBtn.setColorFilter(Color.WHITE);
        backBtn.setBackgroundColor(Color.TRANSPARENT);
        backBtn.setPadding(16, 16, 24, 16);
        backBtn.setOnClickListener(v -> finishWithResult());
        topBar.addView(backBtn);

        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);

        TextView titleTv = new TextView(this);
        titleTv.setText(title != null && !title.isEmpty() ? title : "Lecture vidéo");
        titleTv.setTextColor(Color.WHITE);
        titleTv.setTextSize(16f);
        titleTv.setSingleLine(true);
        titleCol.addView(titleTv);

        if (subtitle != null && !subtitle.isEmpty()) {
            TextView subTv = new TextView(this);
            subTv.setText(subtitle);
            subTv.setTextColor(Color.parseColor("#CBD5E1"));
            subTv.setTextSize(12f);
            subTv.setSingleLine(true);
            titleCol.addView(subTv);
        }

        topBar.addView(titleCol);
        root.addView(topBar);

        playerView.setControllerVisibilityListener((PlayerView.ControllerVisibilityListener) visibility -> {
            topBar.setVisibility(visibility);
        });

        setContentView(root);

        if (videoUrl == null || videoUrl.isEmpty()) {
            hasPlaybackError = true;
            finishWithResult();
            return;
        }

        Map<String, String> headers = new HashMap<>();
        if (referer != null && !referer.isEmpty()) {
            headers.put("Referer", referer);
            try {
                Uri rUri = Uri.parse(referer);
                if (rUri.getScheme() != null && rUri.getHost() != null) {
                    headers.put("Origin", rUri.getScheme() + "://" + rUri.getHost());
                }
            } catch (Exception ignored) {}
        }

        String ua = (userAgent != null && !userAgent.isEmpty()) ? userAgent : NativeVideoPlayerPlugin.DEFAULT_UA;
        DefaultHttpDataSource.Factory httpFactory = new DefaultHttpDataSource.Factory()
            .setUserAgent(ua)
            .setAllowCrossProtocolRedirects(true)
            .setConnectTimeoutMs(10000)
            .setReadTimeoutMs(15000);
        if (!headers.isEmpty()) {
            httpFactory.setDefaultRequestProperties(headers);
        }

        DefaultDataSource.Factory dataSourceFactory = new DefaultDataSource.Factory(this, httpFactory);
        player = new ExoPlayer.Builder(this)
            .setSeekBackIncrementMs(10000)
            .setSeekForwardIncrementMs(10000)
            .setMediaSourceFactory(new DefaultMediaSourceFactory(this).setDataSourceFactory(dataSourceFactory))
            .build();

        playerView.setPlayer(player);

        player.addListener(new Player.Listener() {
            @Override
            public void onPlaybackStateChanged(int playbackState) {
                if (playbackState == Player.STATE_BUFFERING) {
                    loadingSpinner.setVisibility(View.VISIBLE);
                } else {
                    loadingSpinner.setVisibility(View.GONE);
                }
                if (playbackState == Player.STATE_ENDED) {
                    isCompleted = true;
                    finishWithResult();
                }
            }

            @Override
            public void onPlayerError(@NonNull PlaybackException error) {
                hasPlaybackError = true;
                loadingSpinner.setVisibility(View.GONE);
                finishWithResult();
            }
        });

        MediaItem mediaItem = MediaItem.fromUri(videoUrl);
        player.setMediaItem(mediaItem);
        if (startPosMs > 0) {
            player.seekTo(startPosMs);
        }
        player.prepare();
        player.play();
    }

    private void finishWithResult() {
        if (player != null) {
            lastKnownPositionMs = Math.max(0L, player.getCurrentPosition());
            long d = player.getDuration();
            if (d > 0) lastKnownDurationMs = d;
        }
        Intent data = new Intent();
        data.putExtra(EXTRA_RESULT_POS_MS, lastKnownPositionMs);
        data.putExtra(EXTRA_RESULT_DUR_MS, lastKnownDurationMs);
        data.putExtra(EXTRA_RESULT_COMPLETED, isCompleted);
        data.putExtra(EXTRA_RESULT_ERROR, hasPlaybackError);
        setResult(Activity.RESULT_OK, data);
        finish();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        finishWithResult();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (player != null) {
            lastKnownPositionMs = Math.max(0L, player.getCurrentPosition());
            long d = player.getDuration();
            if (d > 0) lastKnownDurationMs = d;
            player.pause();
        }
    }

    @Override
    protected void onDestroy() {
        if (player != null) {
            player.release();
            player = null;
        }
        super.onDestroy();
    }
}
