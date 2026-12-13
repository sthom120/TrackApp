import { answered } from "../data/records";

export default function RecordDetails({ record }) {
  if (record.type === "daily") {
    return <>

      {record.legacy && <p>Older entry. The date may be UTC, labels are reconstructed and 5/10 may have been prefilled.</p>}
      {Object.entries(record.answers ?? {}).filter(([, value]) => answered(value)).map(([id, value]) => {
        const q = record.snapshots?.[id];
        const guide = q?.guide;
        const meaning = guide?.descriptors.find(d => d.value === Number(value));
        return <p key={id}>
          <strong>{q?.label ?? id}</strong>{" "}{String(value)}{q?.type === "scale" && "/10"}
          {guide && <><br />{guide.name} · {meaning?.label} (0 = {guide.minLabel}, 10 = {guide.maxLabel})</>}
        </p>;
      })}
    </>;
  }
  if (record.type === "treatment") return <>
    <p>{new Date(record.startedAt).toLocaleString()}</p>
    <p>{record.comments || "No observations"}</p>
  </>;
  return <>
    {record.endedAt && <p>Ended {new Date(record.endedAt).toLocaleString()}</p>}
    {Object.entries(record.sites ?? {}).map(([name, side]) => <p key={name}>{name} · {side}</p>)}
    {!!record.descriptors?.length && <p>{record.descriptors.join(", ")}</p>}
    {Object.entries(record.relief ?? {}).map(([item, effect]) => <p key={item}>{item} · {effect}</p>)}
    <time dateTime={record.startedAt}>{new Date(record.startedAt).toLocaleString()}</time>
    {!/(Z|[+-]\d\d:\d\d)$/.test(record.startedAt) && <p>Older entry. Time zone unknown, shown as local time. A 5/10 severity may have been prefilled.</p>}
    <p>Severity {record.severity == null ? "unanswered" : record.severity + "/10"}</p>
    {record.location && <p>Location · {record.location}</p>}
    {!!record.context?.length && <p>Context · {record.context.join(", ")}</p>}
    {record.comments && <p>{record.comments}</p>}
  </>;
}
