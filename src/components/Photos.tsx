export function Photos({ ids }: { ids: string[] }) {
  if (!ids.length) return null;
  return (
    <div className={`photos n${ids.length}`}>
      {ids.map((id) => (
        <a key={id} href={`/u/${id}`} target="_blank" rel="noreferrer">
          <img src={`/u/${id}`} alt="첨부 사진" loading="lazy" />
        </a>
      ))}
    </div>
  );
}
