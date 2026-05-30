# 3D Tilt Card with React Three Fiber

Episode 7 of **Build It in the Browser** — a floating profile card that tilts to follow your cursor and springs back to center, in about ninety lines of TypeScript with React Three Fiber and drei.

📺 Watch it: https://www.codegiz.com/blog/tilt-card-r3f

## Run it

```bash
npm install
npm run dev
```

Then open the URL Vite prints. Move your mouse and the card leans toward it.

## What's in here

- `src/main.tsx` — the whole app: the Card component (drei RoundedBox panels + the `useFrame` icon spin) and the App component (Canvas, lights, ground, Float, PresentationControls).
- `index.html` — a single full-window root div. Fiber creates the canvas.

## The shape of the lesson

1. Scaffold a React + TypeScript project, then `npm install three @react-three/fiber @react-three/drei @types/three`.
2. Trim `index.html` to a full-window root div.
3. Build the card from drei `RoundedBox` panels (body, header, bars), a sphere avatar, and a floating torus-knot icon, all inside one `group`.
4. Spin the icon every frame with `useFrame`, scaled by `delta`.
5. Wrap the scene in a `Canvas` with `shadows`, a camera, lights, and a ground plane.
6. Wrap the card in `Float` (idle drift) and `PresentationControls` (tilt to cursor, spring back).

## Three takeaways

1. **`PresentationControls` is the entire interaction.** One component turns pointer movement into a spring-damped 3D tilt — no event handlers, no math.
2. **drei gives you production-ready primitives.** `RoundedBox` and `Float` mean rounded corners and idle motion for free.
3. **`useFrame` is the animation loop.** Spin a ref a little every frame, scaled by `delta`, and the motion is smooth on any monitor.

Part of the [Codegiz](https://www.codegiz.com) **Build It in the Browser** series. AI-produced, human-reviewed.
