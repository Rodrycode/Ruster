package com.yuanxrodry.ruster;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/** Para el atajo que sale al mantener pulsado el icono. */
public class AbrePrivada extends Activity {

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        startActivity(new Intent(this, Privada.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        finish();
    }
}
