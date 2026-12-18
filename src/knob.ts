import {
  AmbientLight,
  Color,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OrthographicCamera,
  Scene,
  Shape,
  Vector2,
  WebGLRenderer,
} from "three";

// One frame per change. No render loop, and no graphics work while the dial rests.
export function createKnob(
  container: HTMLElement,
  context: WebGL2RenderingContext,
) {
  const canvas = context.canvas as HTMLCanvasElement;
  const renderer = new WebGLRenderer({
    canvas,
    context,
    antialias: true,
    alpha: true,
  });
  const scene = new Scene(),
    camera = new OrthographicCamera(-1.08, 1.08, 1.08, -1.08, 0.1, 100);
  camera.position.z = 7;
  const housing = new Group(),
    rotor = new Group();
  housing.rotation.x = -0.24;
  housing.position.y = -0.055;
  housing.add(rotor);
  scene.add(housing);
  const ink = new MeshBasicMaterial({ color: 0x201c17 });
  const dark = new MeshStandardMaterial({ color: 0x201d19, roughness: 0.54 });
  const gold = new MeshStandardMaterial({
    color: 0xffcf0f,
    metalness: 0.14,
    roughness: 0.48,
  });
  const brass = new MeshStandardMaterial({
    color: 0xffab08,
    metalness: 0.24,
    roughness: 0.43,
  });
  const cap = new MeshStandardMaterial({
    color: 0xffd51e,
    roughness: 0.54,
    metalness: 0.03,
  });
  function layer(
    r: number,
    z: number,
    depth: number,
    material: typeof dark | typeof ink,
    owner = rotor,
  ) {
    const mesh = new Mesh(new CylinderGeometry(r, r, depth, 128), material);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.z = z;
    owner.add(mesh);
  }
  function bevel(profile: number[][], material: typeof dark | typeof ink) {
    const geo = new LatheGeometry(
      profile.map(([x, y]) => new Vector2(x, y)),
      160,
    );
    const m = new Mesh(geo, material);
    m.rotation.x = Math.PI / 2;
    rotor.add(m);
  }
  layer(1.02, 0, 0.165, ink, housing);
  layer(0.998, 0.13, 0.22, brass);
  // Short vertical grips around the edge of the machined collar.
  const ridges = new InstancedMesh(
    new CylinderGeometry(0.018, 0.017, 0.18, 6),
    brass,
    92,
  );
  const part = new Object3D();
  for (let n = 0; n < 92; n++) {
    const a = (Math.PI * 2 * n) / 92;
    part.rotation.set(Math.PI / 2, 0, a);
    part.position.set(0.99 * Math.cos(a), 0.99 * Math.sin(a), 0.15);
    part.updateMatrix();
    ridges.setMatrixAt(n, part.matrix);
  }
  rotor.add(ridges);
  layer(1.009, 0.238, 0.035, ink);
  bevel(
    [
      [0.982, 0.25],
      [0.978, 0.276],
      [0.945, 0.308],
      [0.915, 0.327],
      [0.87, 0.342],
      [0.845, 0.342],
    ],
    gold,
  );
  layer(0.85, 0.331, 0.023, cap);
  layer(0.845, 0.345, 0.008, ink);
  layer(0.827, 0.353, 0.012, cap);
  bevel(
    [
      [0.827, 0.355],
      [0.818, 0.366],
      [0.8, 0.369],
      [0, 0.371],
    ],
    cap,
  );
  layer(0.46, 0.381, 0.028, brass, housing);
  layer(0.445, 0.404, 0.032, dark, housing);
  layer(0.421, 0.425, 0.008, ink, housing);
  const bolt = new Shape();
  const points = [
    [0.085, 0.31],
    [-0.22, -0.026],
    [0.002, -0.026],
    [-0.08, -0.296],
    [0.227, 0.08],
    [0.017, 0.08],
    [0.115, 0.31],
  ];
  points.forEach(([x, y], j) => {
    if (j) bolt.lineTo(x, y);
    else bolt.moveTo(x, y);
  });
  bolt.closePath();
  const symbol = new Mesh(
    new ExtrudeGeometry(bolt, {
      depth: 0.018,
      bevelSize: 0.006,
      bevelThickness: 0.004,
      bevelSegments: 2,
    }),
    new MeshBasicMaterial({ color: 0xffda24 }),
  );
  housing.add(symbol);
  symbol.position.z = 0.43;
  const pointer = new Shape();
  pointer.absarc(0, 0.895, 0.063, 0, Math.PI, false);
  pointer.lineTo(-0.063, 0.59);
  pointer.absarc(0, 0.59, 0.063, Math.PI, 2 * Math.PI, false);
  pointer.closePath();
  const marker = new Mesh(
    new ExtrudeGeometry(pointer, {
      depth: 0.022,
      bevelSize: 0.014,
      bevelThickness: 0.012,
      bevelSegments: 4,
      curveSegments: 18,
    }),
    dark,
  );
  marker.position.z = 0.37;
  rotor.add(marker);
  const light = new DirectionalLight(0xfffbea, 2.18);
  light.position.set(-3, 5, 4.5);
  const bounce = new DirectionalLight(0xffe197, 0.95);
  bounce.position.set(4, -0.3, 0.4);
  scene.add(light, bounce, new AmbientLight(new Color("#fffdf8"), 1.58));
  let current = 0;
  const draw = (angle: number) => {
    current = angle;
    rotor.rotation.z = -MathUtils.degToRad(angle);
    renderer.render(scene, camera);
  };
  function resize() {
    const px = Math.round(
      container.clientWidth *
        Math.min(devicePixelRatio * 1.3, innerWidth < 741 ? 1.75 : 2.25),
    );
    if (px > 0) {
      renderer.setSize(px, px, false);
      draw(current);
    }
  }
  canvas.setAttribute("aria-hidden", "true");
  canvas.addEventListener("webglcontextlost", () =>
    container.classList.remove("rendered"),
  );
  canvas.addEventListener("webglcontextrestored", () => {
    resize();
    container.classList.add("rendered");
  });
  resize();
  new ResizeObserver(resize).observe(container);
  container.append(canvas);
  container.classList.add("rendered");
  return draw;
}
