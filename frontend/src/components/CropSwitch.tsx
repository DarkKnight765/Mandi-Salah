import { allCrops, BUTTONS } from '../lib/crops'
import { useUi } from '../lib/i18n'
import { Segmented } from './ui'

/** One crop at a time: the first five as pressed cells, like the dialect switch; the rest in a menu. */
export default function CropSwitch({ crop, onChange }: { crop: string; onChange: (c: string) => void }) {
  const { lang } = useUi()
  const crops = allCrops()
  const more = crops.slice(BUTTONS)
  const inMore = more.some((c) => c.key === crop)
  return (
    <div className="flex flex-wrap items-stretch gap-2">
      <Segmented label={lang === 'hi' ? 'फ़सल' : 'Crop'} value={inMore ? '' : crop} onChange={onChange}
                 options={crops.slice(0, BUTTONS).map((x) => [x.key, x[lang], lang === 'hi' ? 'hi' : undefined])}
                 className="grow sm:grow-0 [&>button]:min-h-11 [&>button]:grow [&>button]:text-[0.95rem]" />
      {more.length > 0 && (
        <select aria-label={lang === 'hi' ? 'और फ़सलें' : 'More crops'} value={inMore ? crop : ''}
                onChange={(e) => e.target.value && onChange(e.target.value)}
                className={`field !w-auto grow font-semibold sm:grow-0 ${inMore ? '!border-reflect shadow-[inset_0_0_0_1.5px_var(--color-reflect)]' : ''}`}>
          <option value="" disabled>{lang === 'hi' ? 'और फ़सलें…' : 'More crops…'}</option>
          {more.map((c) => <option key={c.key} value={c.key}>{c[lang]}</option>)}
        </select>
      )}
    </div>
  )
}
