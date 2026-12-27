export function IllustrationNote({ photos = false }: { photos?: boolean }) {
  return (
    <p className="measure mt-3 text-sm leading-6 text-stone-600">
      These AI-generated {photos ? "photos" : "illustrations"} show color and styling ideas. They don’t
      show customer results. People with many different features can wear the same palette.
    </p>
  );
}
