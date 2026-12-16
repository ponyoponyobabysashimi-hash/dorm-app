"use client";

// Astryx 입력칸은 값이 상태로만 움직인다(controlled). 서버 화면에서 그냥 쓰도록 상태를 여기서 들고,
// 서버 함수 폼이 읽는 이름(name)으로 제출되게 묶어 둔 얇은 포장들.
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { DateTimeInput, type ISODateTimeString } from "@astryxdesign/core/DateTimeInput";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { TimeInput, type ISOTimeString } from "@astryxdesign/core/TimeInput";
import { NumberInput } from "@astryxdesign/core/NumberInput";

/** 서버 함수가 끝나면 React가 폼을 reset 한다. 상태로 들고 있는 값도 그때 처음 값으로 돌린다 */
function useResetWithForm(reset: () => void) {
  const ref = useRef<HTMLSpanElement>(null);
  const fn = useRef(reset);
  fn.current = reset;
  useEffect(() => {
    const form = ref.current?.closest("form");
    const on = () => fn.current();
    form?.addEventListener("reset", on);
    return () => form?.removeEventListener("reset", on);
  }, []);
  return <span ref={ref} hidden />;
}

type Variant = "primary" | "secondary" | "ghost" | "destructive";

export function Submit({ label, variant = "primary", size, full }: { label: string; variant?: Variant; size?: "sm" | "md" | "lg"; full?: boolean }) {
  const { pending } = useFormStatus();
  return <Button type="submit" label={label} variant={variant} size={size} isLoading={pending} width={full ? "100%" : undefined} />;
}

type FieldProps = {
  label: string; name: string; value?: string; placeholder?: string; description?: string;
  required?: boolean; maxLength?: number; hideLabel?: boolean;
};

export function Field({ type = "text", inputMode, autoFocus, autoComplete, ...p }: FieldProps & {
  type?: "text" | "password" | "search"; inputMode?: "numeric" | "text"; autoFocus?: boolean; autoComplete?: string;
}) {
  const [v, setV] = useState(p.value ?? "");
  const anchor = useResetWithForm(() => setV(p.value ?? ""));
  return (
    <>{anchor}<TextInput
      label={p.label} isLabelHidden={p.hideLabel} htmlName={p.name} value={v} onChange={setV} type={type}
      placeholder={p.placeholder} description={p.description} isRequired={p.required}
      inputMode={inputMode} hasAutoFocus={autoFocus} autoComplete={autoComplete}
    /></>
  );
}

export function Area({ rows = 4, ...p }: FieldProps & { rows?: number }) {
  const [v, setV] = useState(p.value ?? "");
  const anchor = useResetWithForm(() => setV(p.value ?? ""));
  return (
    <>{anchor}<TextArea
      label={p.label} isLabelHidden={p.hideLabel} htmlName={p.name} value={v} onChange={setV} rows={rows}
      placeholder={p.placeholder} description={p.description} isRequired={p.required} htmlMaxLength={p.maxLength}
    /></>
  );
}

/** 체크하면 name=value("1")로 제출. 서버는 "1"인지 본다 */
export function Check({ label, name, checked = false, description, value = "1" }: { label: string; name: string; checked?: boolean; description?: string; value?: string }) {
  const [on, setOn] = useState(checked);
  const anchor = useResetWithForm(() => setOn(checked));
  return (
    <>{anchor}
      <CheckboxInput label={label} description={description} value={on} onChange={(c) => setOn(c === true)} />
      {on && <input type="hidden" name={name} value={value} />}
    </>
  );
}

export function Choice({ label, name, options, value }: { label: string; name: string; options: string[]; value?: string }) {
  const [v, setV] = useState(value ?? options[0]);
  return (
    <>
      <SegmentedControl label={label} value={v} onChange={setV} layout="fill" size="lg">
        {options.map((o) => <SegmentedControlItem key={o} value={o} label={o} />)}
      </SegmentedControl>
      <input type="hidden" name={name} value={v} />
    </>
  );
}

/** 서버는 datetime-local 모양(YYYY-MM-DDTHH:mm)을 받는다 */
export function When({ label, name, min, max }: { label: string; name: string; min?: string; max?: string }) {
  const [v, setV] = useState<ISODateTimeString | undefined>(undefined);
  return (
    <>
      <DateTimeInput label={label} value={v} onChange={setV} min={min as ISODateTimeString | undefined} max={max as ISODateTimeString | undefined} hourFormat="24h" timeIncrement={10} isRequired />
      <input type="hidden" name={name} value={v ? v.slice(0, 16) : ""} />
    </>
  );
}

/** 주소로 움직이는 탭(정렬·특별실). 지금 탭은 value로 표시 */
export function LinkTabs({ label, value, tabs }: { label: string; value: string; tabs: { value: string; label: string; href: string }[] }) {
  return (
    <nav aria-label={label}>
      <TabList value={value} onChange={() => {}} hasDivider layout="fill">
        {tabs.map((t) => <Tab key={t.value} value={t.value} label={t.label} href={t.href} />)}
      </TabList>
    </nav>
  );
}

/** 시각 칸. 서버는 HH:mm을 받는다 */
export function Time({ label, name, value }: { label: string; name: string; value?: string }) {
  const [v, setV] = useState<ISOTimeString | undefined>((value || undefined) as ISOTimeString | undefined);
  return (
    <>
      <TimeInput label={label} isLabelHidden value={v} onChange={setV} hourFormat="24h" />
      <input type="hidden" name={name} value={v ? v.slice(0, 5) : ""} />
    </>
  );
}

export function Num({ label, name, value, min, max }: { label: string; name: string; value: number; min?: number; max?: number }) {
  const [v, setV] = useState<number | null>(value);
  return <NumberInput label={label} htmlName={name} value={v} onChange={setV} min={min} max={max} isRequired />;
}
