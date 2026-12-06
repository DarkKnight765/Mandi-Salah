import { allCrops, BUTTONS } from '../lib/crops'
import { useUi } from '../lib/i18n'

/** One crop at a time: the first five as pressed/unpressed cells, like the dialect switch; the rest in a menu. */
export default function CropSwitch({ crop, onChange }: { crop: string; onChange: (c: string) => void }) {
  const { lang } = useUi()
  const crops = allCrops()
  const more = crops.slice(BUTTONS)
  const inMore = more.some((c) => c.key === crop)
  return (
    <div className="flex flex-wrap items-stretch gap-2">
      <div role="group" aria-label={lang === 'hi' ? 'फ़सल' : 'Crop'} className="grid grow grid-cols-5 border-[1.5px] border-ink sm:inline-grid sm:grow-0">
        {crops.slice(0, BUTTONS).map((x) => (
          <button key={x.key} type="button" aria-pressed={crop === x.key} onClick={() => onChange(x.key)}
                  className={`min-h-11 px-1 text-[0.95rem] font-semibold transition-colors sm:px-3 not-first:border-l-[1.5px] not-first:border-ink ${
                    crop === x.key ? 'bg-ink text-white' : 'hover:bg-paper-dim'}`}>
            {x[lang]}
          </button>
        ))}
      </div>
      {more.length > 0 && (
        <select aria-label={lang === 'hi' ? 'और फ़सलें' : 'More crops'} value={inMore ? crop : ''}
                onChange={(e) => e.target.value && onChange(e.target.value)}
                className={`min-h-11 grow border-[1.5px] border-ink px-3 text-[0.95rem] font-semibold sm:grow-0 ${
                  inMore ? 'bg-ink text-white' : 'bg-paper hover:bg-paper-dim'}`}>
          <option value="" disabled className="bg-paper text-ink">{lang === 'hi' ? 'और फ़सलें…' : 'More crops…'}</option>
          {more.map((c) => <option key={c.key} value={c.key} className="bg-paper text-ink">{c[lang]}</option>)}
        </select>
      )}
    </div>
  )
}
