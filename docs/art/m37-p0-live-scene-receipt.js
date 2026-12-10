// Run only in the LEAD-approved disposable private game page's DevTools console.
// No new renderer, no quality/state mutation, no benchmark/visual PASS inference.
// sceneInfo() deliberately renders one frame with the existing renderer; not a timed gameplay sample.
(() => {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname))
    throw new Error('M37: use the approved private local game only');
  const tf = window.__tf;
  if (!tf?.scene || typeof tf.sceneInfo !== 'function')
    throw new Error('M37: existing live game test API not ready');
  const scene = tf.scene;
  const group = scene.children.find(o => o.name === 'sky');
  const skies = group?.children.filter(o => o.isMesh && o.material?.isShaderMaterial && o.material?.uniforms?.sunDir) ?? [];
  const discs = group?.children.filter(o => o.isMesh && o.geometry?.type === 'SphereGeometry' && o.geometry.parameters?.radius === 9) ?? [];
  // The sun has an explicit target added to the scene; the fill does not. Software GL may disable castShadow.
  const lights = scene.children.filter(o => o.isDirectionalLight && o.target?.parent === scene);
  if (skies.length !== 1 || discs.length !== 1 || lights.length !== 1)
    throw new Error('M37: live object identity ambiguous: ' + JSON.stringify({skies:skies.length,discs:discs.length,lights:lights.length}));
  const [dome] = skies, [disc] = discs, [light] = lights;
  const shadow = light.shadow;
  const info = tf.sceneInfo();
  const center = light.target.getWorldPosition(light.position.clone());
  const pos = light.getWorldPosition(light.position.clone());
  const keyDir = pos.clone().sub(center).normalize();
  const discDir = disc.getWorldPosition(pos.clone()).sub(center).normalize();
  const shared = dome.material.uniforms.sunDir;
  const uniformDir = shared.value.clone().normalize();
  const waters = [];
  scene.traverse(o => {
    const u = o.material?.uniforms;
    if (o.isMesh && u?.uDay && u?.uDepth && u?.sunDir) {
      waters.push({name:o.name || '(unnamed)', sharedDirectionObject:u.sunDir === shared, sharedDirectionValue:u.sunDir.value === shared.value});
    }
  });
  const enabled = info.shadows === true && light.castShadow && !!shadow.map;
  const shadowProbe = enabled ? {
    targetInside:shadow.getFrustum().containsPoint(center),
    targetNdc:center.clone().project(shadow.camera).toArray(),
    six10mPointsInside:[[10,0,0],[-10,0,0],[0,10,0],[0,-10,0],[0,0,10],[0,0,-10]].map(a =>
      shadow.getFrustum().containsPoint(center.clone().add(pos.clone().set(...a)))),
  } : null;
  const angle = (a,b) => Math.atan2(a.clone().cross(b).length(),a.dot(b))*180/Math.PI;
  const result = {
    scope:'live single-frame source/state receipt, not GPU timing or visual acceptance',
    state:{timeOfDay:tf.state.timeOfDay,quality:tf.state.quality,weather:tf.state.weather,mapId:tf.state.mapId},
    target:center.toArray(), light:pos.toArray(), distance:pos.distanceTo(center),
    keyElevationDeg:Math.asin(Math.max(-1,Math.min(1,keyDir.y)))*180/Math.PI,
    discToUniformDeg:angle(discDir,uniformDir), keyToUniformDeg:angle(keyDir,uniformDir),
    translationFreeVertexExpression:dome.material.vertexShader.includes('modelMatrix * vec4(position, 0.0)'),
    water:waters,
    shadow:{active:enabled,near:shadow.camera.near,far:shadow.camera.far,depth:shadow.camera.far-shadow.camera.near,
      mapSize:shadow.mapSize.toArray(), probe:shadowProbe},
    counters:{calls:info.drawCalls,triangles:info.triangles,geometries:info.geometries,textures:info.textures},
    panorama:info.skyPanorama,
  };
  console.log('M37_LIVE_SCENE ' + JSON.stringify(result));
  return result;
})();
