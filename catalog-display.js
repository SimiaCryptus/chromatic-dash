/**
 * games/chromatic-dash/catalog-display.js
 * Custom 3D catalog backdrop for Chromatic Dash:
 * High-speed scrolling neon spikes, glowing portal rings, and a spinning
 * geometric runner cube vaulting across the skyline.
 */

export function createCatalogDisplay({ THREE, group, accentColor }) {
  const Z_PLANE = -5.4;
  const trackY = 2.6;

  // Glowing horizontal rhythm baseline
  const track = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.1, 0.12),
    new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.55 })
  );
  track.position.set(0, trackY, Z_PLANE);
  group.add(track);

  // Scrolling geometric spikes along the track
  const spikeGeo = new THREE.ConeGeometry(0.32, 0.72, 4);
  const spikeMat = new THREE.MeshStandardMaterial({
    color: 0xff3e9d,
    emissive: 0xff3e9d,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });
  const spikes = [];
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Mesh(spikeGeo, spikeMat);
    s.position.set(-12 + i * 2.2, trackY + 0.36, Z_PLANE);
    group.add(s);
    spikes.push(s);
  }

  // Glowing portal rings (Ship / Wave / Gravity portals)
  const portalColors = ['#00e5ff', '#ffbe0b', '#a86bff'];
  const portals = portalColors.map((hex, i) => {
    const p = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.09, 10, 28),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(hex), transparent: true, opacity: 0.8 })
    );
    p.scale.set(0.55, 1.25, 1);
    p.position.set(-8 + i * 8, trackY + 1.6, Z_PLANE - 0.5);
    group.add(p);
    return p;
  });

  // Spinning rhythm runner cube hopping over the spikes
  const runner = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.68, 0.68),
    new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    })
  );
  runner.position.set(-3.8, trackY + 0.4, Z_PLANE + 0.1);
  group.add(runner);

  // Wave trail zigzag ribbon in the upper sky
  const wavePts = [];
  for (let i = 0; i < 16; i++) {
    wavePts.push(new THREE.Vector3(-10 + i * 1.4, 5.4 + (i % 2 === 0 ? -0.6 : 0.6), Z_PLANE - 1.2));
  }
  const waveGeo = new THREE.BufferGeometry().setFromPoints(wavePts);
  const waveLine = new THREE.Line(
    waveGeo,
    new THREE.LineBasicMaterial({ color: 0xffbe0b, transparent: true, opacity: 0.72 })
  );
  group.add(waveLine);

  return {
    update(dt, t) {
      const scroll = 4.2 * dt;
      for (const s of spikes) {
        s.position.x -= scroll;
        if (s.position.x < -12.5) s.position.x += 26.4;
      }
      for (const p of portals) {
        p.position.x -= scroll * 0.75;
        if (p.position.x < -12) p.position.x += 24;
        p.rotation.y = Math.sin(t * 2 + p.position.x) * 0.35;
      }
      // Rhythmic cube jump arc
      const beat = (t * 1.9) % 1;
      const jump = Math.sin(beat * Math.PI);
      runner.position.y = trackY + 0.4 + jump * 1.65;
      runner.rotation.z = -t * 5.2;

      // Scroll wave zigzag
      waveLine.position.x = -((t * 2.8) % 2.8);
    },
  };
}
