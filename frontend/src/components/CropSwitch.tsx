import { BUTTONS } from '../lib/crops'
import { useUi } from '../lib/i18n'

/** One crop at a time: the first five as filter chips; the rest in a menu. */
export default function CropSwitch({ crop, onChange }: { crop: string; onChange: (c: string) => void }) {
  const { lang, crops } = useUi()
  if (!crops.length) return null
  const more = crops.slice(BUTTONS)
  const inMore = more.some((c) => c.key === crop)
  return (
    <div className="crop-picker">
      <span className="crop-picker-label">{lang === 'hi' ? 'फ़सल चुनें' : 'Choose a crop'}</span>
      <div className="crop-picker-controls">
        <div role="group" aria-label={lang === 'hi' ? 'फ़सल' : 'Crop'} className="crop-chips">
          {crops.slice(0, BUTTONS).map((x) => (
            <button key={x.key} type="button" aria-pressed={crop === x.key} onClick={() => onChange(x.key)}
                    className="crop-chip">
              {x[lang]}
            </button>
          ))}
        </div>
        {more.length > 0 && (
          <select aria-label={lang === 'hi' ? 'और फ़सलें' : 'More crops'} value={inMore ? crop : ''}
                  onChange={(e) => e.target.value && onChange(e.target.value)}
                  className="crop-select">
            <option value="" disabled className="bg-paper text-ink">{lang === 'hi' ? 'और फ़सलें…' : 'More crops…'}</option>
            {more.map((c) => <option key={c.key} value={c.key} className="bg-paper text-ink">{c[lang]}</option>)}
          </select>
        )}
      </div>
    </div>
  )
}
