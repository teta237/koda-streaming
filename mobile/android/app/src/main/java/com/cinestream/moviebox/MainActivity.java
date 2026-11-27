package com.cinestream.moviebox;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(OtaUpdatePlugin.class);
        super.onCreate(savedInstanceState);

        SharedPreferences prefs = getSharedPreferences(OtaUpdatePlugin.PREFS_NAME, Context.MODE_PRIVATE);
        String otaPath = prefs.getString(OtaUpdatePlugin.KEY_BUNDLE_PATH, "");
        if (otaPath != null && !otaPath.isEmpty()) {
            File indexFile = new File(otaPath, "index.html");
            if (indexFile.exists()) {
                getBridge().setServerBasePath(otaPath);
            }
        }
    }
}
