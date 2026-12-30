import { Chat } from "./chat";
import { Shell } from "./shell";

export default function Home() {
  return (
    <Shell title="Чат з законодавством" nav={{ href: "/quality", label: "Якість у цифрах" }}>
      <Chat />
    </Shell>
  );
}
