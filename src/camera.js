// Dynamic Racing Camera Rig (Title Hero Showcase, Chase, Low Action & Diorama modes)
import { v, sin, cos, damp, clamp } from './math.js';

export const CAMERA_MODES = ['Chase', 'Low Action', 'Diorama'];

export function createCameraRig(ink) {
  const camPos = v(-190, 8, 98);
  const camLook = v(-200, 4, 80);
  let camFov = 42;
  let cameraMode = 0;
  let transitionTimer = 0;

  function snapToPlayer(player, baseFov = 42) {
    if (!player) return;
    const fx = sin(player.yaw);
    const fz = cos(player.yaw);
    camPos.set(player.pos.x - fx * 13.8, player.pos.y + 5.4, player.pos.z - fz * 13.8);
    camLook.set(player.pos.x + fx * 12.0, player.pos.y + 1.9, player.pos.z + fz * 12.0);
    camFov = baseFov;
  }

  function update(dt, t, mode, player, settings) {
    if (mode === 'title' && player) {
      // Heroic front-3/4 showroom sweep framing the FULL selected car cleanly on the RIGHT half of the screen
      // so the left-anchored Title Sketchbook Card NEVER covers any part of the vehicle!
      const orbitA = 0.52 + sin(t * 0.42) * 0.48;
      const dist = 13.2;
      const desiredPos = v(
        player.pos.x + sin(player.yaw + orbitA) * dist,
        player.pos.y + 3.5 + sin(t * 0.55) * 0.28,
        player.pos.z + cos(player.yaw + orbitA) * dist
      );
      // Shift look target to camera-left so the hero car sits cleanly in the open right showroom half!
      const toCar = v().subVectors(player.pos, desiredPos).setY(0).normalize();
      const camRight = v(-toCar.z, 0, toCar.x);
      const focus = v(
        player.pos.x - camRight.x * 3.15,
        player.pos.y + 1.45,
        player.pos.z - camRight.z * 3.15
      );
      camPos.lerp(desiredPos, 1 - Math.exp(-5.0 * dt));
      camLook.lerp(focus, 1 - Math.exp(-5.2 * dt));
      camFov = damp(camFov, 41, 4, dt);
      ink.setCameraLook(camPos, camLook, camFov);
      ink.updateSunTarget(player.pos);
      return;
    }

    if (!player) return;
    const fx = sin(player.yaw);
    const fz = cos(player.yaw);
    const speedRatio = clamp(Math.abs(player.vf) / 76, 0, 1.38);
    const airBonus = clamp((player.airY || 0) * 0.45, 0, 3.2);
    if (transitionTimer > 0) transitionTimer = Math.max(0, transitionTimer - dt);

    let desiredPos;
    let desiredLook;
    let targetFov =
      settings.baseFov +
      speedRatio * 16.0 +
      (player.highlighterTimer > 0 ? 15.0 : player.boostTimer > 0 ? 8.5 + player.boostTier * 1.8 : 0) +
      airBonus * 1.8;
    let camRoll = 0;

    if (cameraMode === 0) {
      // Closer, lower chase framing makes road rush past faster for stronger perceived speed.
      const back = 11.4 + speedRatio * 1.9 + airBonus * 0.8;
      const up = 4.55 + speedRatio * 0.42 + airBonus * 0.4;
      desiredPos = v(player.pos.x - fx * back, player.pos.y + up, player.pos.z - fz * back);
      desiredLook = v(player.pos.x + fx * 14.5, player.pos.y + 1.85, player.pos.z + fz * 14.5);
      camRoll = clamp(-player.vl * 0.0032, -0.058, 0.058);
    } else if (cameraMode === 1) {
      const back = 8.4 + speedRatio * 1.25;
      desiredPos = v(player.pos.x - fx * back, player.pos.y + 2.75 + airBonus * 0.3, player.pos.z - fz * back);
      desiredLook = v(player.pos.x + fx * 16.5, player.pos.y + 1.55, player.pos.z + fz * 16.5);
      targetFov += 6.5;
      camRoll = clamp(-player.vl * 0.0040, -0.068, 0.068);
    } else {
      desiredPos = v(player.pos.x - 34, player.pos.y + 42, player.pos.z + 36);
      desiredLook = v(player.pos.x + fx * 8.0, player.pos.y + 1.2, player.pos.z + fz * 8.0);
      targetFov = 36;
    }

    // Smooth intentional glide when player cycles camera modes so it never feels like a glitch.
    const smoothBase = cameraMode === 2 ? 6.5 : 9.6;
    const smooth = transitionTimer > 0 ? 4.4 : smoothBase;
    camPos.x = damp(camPos.x, desiredPos.x, smooth, dt);
    camPos.y = damp(camPos.y, desiredPos.y, smooth * 0.92, dt);
    camPos.z = damp(camPos.z, desiredPos.z, smooth, dt);

    camLook.x = damp(camLook.x, desiredLook.x, smooth * 1.35, dt);
    camLook.y = damp(camLook.y, desiredLook.y, smooth * 1.2, dt);
    camLook.z = damp(camLook.z, desiredLook.z, smooth * 1.35, dt);

    const shakePos = camPos.clone();
    if (settings.cameraShake) {
      if (player.crashShake > 0.02) {
        const amp = player.crashShake * 0.65;
        shakePos.x += (Math.random() - 0.5) * amp;
        shakePos.y += (Math.random() - 0.5) * amp * 0.7;
        shakePos.z += (Math.random() - 0.5) * amp;
      }
      // Subtle high-speed rumble for tactile speed feedback (amplified on boost/highlighter).
      if (speedRatio > 0.72 && player.airY < 0.2 && cameraMode !== 2) {
        const sAmp = (speedRatio - 0.72) * 0.085 + (player.highlighterTimer > 0 ? 0.07 : player.boostTimer > 0 ? 0.04 : 0);
        shakePos.x += Math.sin(t * 47.0) * sAmp;
        shakePos.y += Math.cos(t * 59.0) * sAmp * 0.65;
      }
    }

    camFov = damp(camFov, targetFov, transitionTimer > 0 ? 5.2 : 7.6, dt);
    ink.setCameraLook(shakePos, camLook, camFov, camRoll);
    ink.updateSunTarget(player.pos);
  }

  return {
    pos: camPos,
    get mode() {
      return cameraMode;
    },
    get modeName() {
      return CAMERA_MODES[cameraMode];
    },
    cycleMode() {
      cameraMode = (cameraMode + 1) % CAMERA_MODES.length;
      transitionTimer = 0.75;
      return CAMERA_MODES[cameraMode];
    },
    snapToPlayer,
    update,
  };
}
