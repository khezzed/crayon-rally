// Dynamic Racing Camera Rig (Title Hero Showcase, Chase, Low Action & Diorama modes)
import { v, sin, cos, damp, clamp } from './math.js';

export const CAMERA_MODES = ['Chase', 'Low Action', 'Diorama'];

export function createCameraRig(ink) {
  const camPos = v(-190, 8, 98);
  const camLook = v(-200, 4, 80);
  let camFov = 42;
  let cameraMode = 0;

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

    let desiredPos;
    let desiredLook;
    let targetFov =
      settings.baseFov +
      speedRatio * 9.5 +
      (player.highlighterTimer > 0 ? 11.5 : player.boostTimer > 0 ? 6.0 + player.boostTier * 1.4 : 0) +
      airBonus * 1.6;
    let camRoll = 0;

    if (cameraMode === 0) {
      const back = 13.6 + speedRatio * 2.1 + airBonus * 0.8;
      const up = 5.45 + speedRatio * 0.55 + airBonus * 0.4;
      desiredPos = v(player.pos.x - fx * back, player.pos.y + up, player.pos.z - fz * back);
      desiredLook = v(player.pos.x + fx * 12.8, player.pos.y + 1.9, player.pos.z + fz * 12.8);
      camRoll = clamp(-player.vl * 0.0024, -0.045, 0.045);
    } else if (cameraMode === 1) {
      const back = 9.6 + speedRatio * 1.3;
      desiredPos = v(player.pos.x - fx * back, player.pos.y + 3.15 + airBonus * 0.3, player.pos.z - fz * back);
      desiredLook = v(player.pos.x + fx * 14.8, player.pos.y + 1.65, player.pos.z + fz * 14.8);
      targetFov += 5;
      camRoll = clamp(-player.vl * 0.0032, -0.055, 0.055);
    } else {
      desiredPos = v(player.pos.x - 34, player.pos.y + 42, player.pos.z + 36);
      desiredLook = v(player.pos.x + fx * 8.0, player.pos.y + 1.2, player.pos.z + fz * 8.0);
      targetFov = 36;
    }

    const smooth = cameraMode === 2 ? 6.5 : 9.4;
    camPos.x = damp(camPos.x, desiredPos.x, smooth, dt);
    camPos.y = damp(camPos.y, desiredPos.y, smooth * 0.92, dt);
    camPos.z = damp(camPos.z, desiredPos.z, smooth, dt);

    camLook.x = damp(camLook.x, desiredLook.x, smooth * 1.35, dt);
    camLook.y = damp(camLook.y, desiredLook.y, smooth * 1.2, dt);
    camLook.z = damp(camLook.z, desiredLook.z, smooth * 1.35, dt);

    const shakePos = camPos.clone();
    if (settings.cameraShake && player.crashShake > 0.02) {
      const amp = player.crashShake * 0.65;
      shakePos.x += (Math.random() - 0.5) * amp;
      shakePos.y += (Math.random() - 0.5) * amp * 0.7;
      shakePos.z += (Math.random() - 0.5) * amp;
    }

    camFov = damp(camFov, targetFov, 7.2, dt);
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
      return CAMERA_MODES[cameraMode];
    },
    snapToPlayer,
    update,
  };
}
