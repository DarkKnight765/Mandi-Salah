import { CROPS, type DashCrop } from '../lib/api'
import { cropName, useUi } from '../lib/i18n'

/** One crop at a time: a row of five pressed/unpressed cells, like the dialect switch. */
export default function CropSwitch({ crop, onChange }: { crop: DashCrop; onChange: (c: DashCrop) => void }) {
  const { lang } = useUi()
  return (
    <div role="group" aria-label={lang === 'hi' ? 'फ़सल' : 'Crop'} className="grid grid-cols-5 border-[1.5px] border-ink sm:inline-grid">
      {CROPS.map((x) => (
        <button key={x} type="button" aria-pressed={crop === x} onClick={() => onChange(x)}
                className={`min-h-11 px-3 text-[0.95rem] font-semibold transition-colors not-first:border-l-[1.5px] not-first:border-ink ${
                  crop === x ? 'bg-ink text-white' : 'hover:bg-paper-dim'}`}>
          {cropName(x, lang)}
        </button>
      ))}
    </div>
  )
}
