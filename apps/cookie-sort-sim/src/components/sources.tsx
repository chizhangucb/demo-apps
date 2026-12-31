const LINKS = [
  ["Antigravity Robotics Plugin", "https://github.com/google-deepmind/robotics-antigravity-plugin", "Google DeepMind, Apache-2.0. The cookie factory idea. No code or images copied."],
  ["MuJoCo", "https://mujoco.org/", "Google DeepMind, Apache-2.0. The official WebAssembly build runs the physics here."],
  ["YAM arm model", "https://github.com/google-deepmind/mujoco_menagerie/tree/main/i2rt_yam", "MuJoCo Menagerie, MIT, Copyright (c) 2025 i2rt robotics. Used unchanged."],
  ["The post that started this", "https://x.com/ZhutianYang_/status/2123233209295249766", "By @ZhutianYang_."],
];

export function Sources() {
  return (
    <section className="text-sm">
      <h2 className="font-semibold">Sources and credits</h2>
      <ul className="mt-2 flex flex-col gap-1">
        {LINKS.map(([name, url, note]) => (
          <li key={url}>
            <a className="font-medium underline underline-offset-2" href={url} target="_blank" rel="noreferrer">
              {name}
            </a>
            : <span className="text-muted-foreground">{note}</span>
          </li>
        ))}
        <li>
          <a className="underline underline-offset-2" href="/yam/LICENSE">
            YAM model MIT license notice
          </a>
        </li>
      </ul>
      <p className="mt-2 text-muted-foreground">
        Live: the physics and our pick controller. Simplified: the grip and the belt. Scripted: the agent replay. No API key, no server, not a benchmark.
      </p>
    </section>
  );
}
