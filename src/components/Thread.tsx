import { ChatMessage, ChatMessageBubble, ChatMessageList } from "@astryxdesign/core/Chat";
import { Card } from "@astryxdesign/core/Card";
import type { Msg } from "@/lib/complaints";
import { ago } from "@/lib/format";
import { Photos } from "./Photos";
import { PhotoPicker } from "./PhotoPicker";
import { Area, Submit } from "./ui";

/** 1:1 민원 대화. mine = 이 화면을 보는 쪽이 보낸 글인지 */
export function Thread({ msgs, mine, them, empty }: { msgs: Msg[]; mine: (m: Msg) => boolean; them: string; empty?: React.ReactNode }) {
  return (
    <Card>
      {msgs.length === 0 ? empty : (
        <ChatMessageList align="top">
          {msgs.map((x) => {
            const me = mine(x);
            return (
              <ChatMessage key={x.id} sender={me ? "user" : "assistant"} name={me ? undefined : them} metadata={ago(x.createdAt)}>
                <ChatMessageBubble variant={me ? "filled" : "ghost"}>
                  <span className="pre">{x.body}</span>
                  {x.photos.length > 0 && <div style={{ marginTop: 8 }}><Photos ids={x.photos} /></div>}
                </ChatMessageBubble>
              </ChatMessage>
            );
          })}
        </ChatMessageList>
      )}
    </Card>
  );
}

/** 대화 아래 글쓰기 칸 */
export function Composer({ action, hidden, photo, label }: { action: (f: FormData) => Promise<void>; hidden?: Record<string, string>; photo?: boolean; label: string }) {
  return (
    <Card>
      <form action={action}>
        {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <Area label={label} hideLabel name="body" maxLength={2000} required placeholder={label} rows={3} />
        <div className="row" style={{ marginTop: 12, alignItems: "flex-end" }}>
          <div className="grow">{photo && <PhotoPicker />}</div>
          <Submit label="보내기" />
        </div>
      </form>
    </Card>
  );
}
