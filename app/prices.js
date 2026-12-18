export const PRICE_KEY = 'summer-anapa-20261218'

export const itemKey = row =>
  row.key || (row.guest ? '12/' : '') + (row.zone || 'Столовая') + '/' + (row.baseName || row.name)

function legal(field, value) {
  if (value === null) return field !== 'qty'
  return Number.isFinite(value) && value >= 0 && value <= 99999999
}

export function readEdits() {
  const clean = Object.create(null)
  try {
    const saved = JSON.parse(localStorage.getItem(PRICE_KEY) || '{}')
    for (const [key, entry] of Object.entries(saved)) {
      if (!entry || !key.includes('/')) continue
      const row = {}
      for (const field of ['qty', 'price', 'altPrice']) {
        if (legal(field, entry[field])) row[field] = entry[field]
      }
      if (Object.keys(row).length) clean[key] = row
    }
  } catch {}
  return clean
}

export function saveEdits(edits) {
  try {
    localStorage.setItem(PRICE_KEY, JSON.stringify(edits))
    return true
  } catch {
    return false
  }
}

export function setPriceEdit(edits, row, field, value) {
  if (!['qty', 'price'].includes(field) || !legal(field, value)) return false
  const id = itemKey(row)
  const stored = field === 'qty' ? field : row.priceField || field
  const base = field === 'qty' ? row.originalQty ?? row.qty :
    Object.hasOwn(row, 'originalPrice') ? row.originalPrice : row.price
  const entry = edits[id] ??= {}
  if (base === value) delete entry[stored]
  else entry[stored] = value
  if (!Object.keys(entry).length) delete edits[id]
  return true
}

const articleFields = ['name', 'spec', 'note', 'url', 'delivery', 'seller']

export function priceRows(items, guests, args, edits = readEdits()) {
  const arg = name => args?.get?.(name) ?? args?.[name]
  const carini = String(arg('decor') || '').toUpperCase() === 'H3710'
  const seats = 12
  function resolve(raw, guest = false) {
    const row = {...raw, guest, seats, zone:raw.zone || 'Столовая', baseName:raw.name}
    row.key = itemKey(row)
    const alternative = carini && Object.hasOwn(raw, 'altPrice')
    if (alternative) {
      for (const field of articleFields) {
        const key = 'alt' + field[0].toUpperCase() + field.slice(1)
        if (Object.hasOwn(raw, key)) row[field] = raw[key]
      }
    }
    row.priceField = alternative ? 'altPrice' : 'price'
    row.originalQty = alternative ? raw.altQty ?? raw.qty : raw.qty
    row.originalPrice = raw[row.priceField]
    const edit = edits?.[row.key]
    row.qty = legal('qty', edit?.qty) ? edit.qty : row.originalQty
    row.price = legal('price', edit?.[row.priceField]) ? edit[row.priceField] : row.originalPrice
    row.total = row.qty === 0 ? 0 : row.price == null ? null : Math.round(row.qty * row.price * 100) / 100
    return row
  }
  const rows = items.map(row => resolve(row))
  return rows
}

export function isEstimated(row) {
  return !!row.estimated && row.qty > 0 && row.price != null && row.price === row.originalPrice
}

export function priceSummary(rows) {
  let cents = 0, missing = 0, estimates = 0, estimatedCents = 0
  for (const row of rows) {
    if (row.total == null) missing++
    else {
      const line = Math.round(row.total * 100)
      cents += line
      if (isEstimated(row)) {
        estimates++
        estimatedCents += line
      }
    }
  }
  return {total:rows.length === missing ? null : cents / 100, missing, count:rows.length,
    estimates, estimatedTotal:estimatedCents / 100,
    withReserve:missing || !rows.length ? null : (cents + Math.round(cents / 10)) / 100}
}

const targets = [
  [/Холодильник Weissgauff/i,'kitchen-fridge'], [/Духовой шкаф|Встроенная СВЧ/i,'kitchen-oven'],
  [/Посудомоечная машина/i,'kitchen-washer'], [/Индукционная панель|Набор для индукции/i,'kitchen-hob'],
  [/Встраиваемая вытяжка/i,'kitchen-hood'], [/Подстольная мойка|Sancos|Giza|Hailo/i,'kitchen-sink'],
  [/Кварцевая столешница/i,'kitchen-worktop'], [/Опора ниши/i,'kitchen-shelf'],
  [/Казан Наманган/i,'grill-cauldron'], [/Диван|Подушка/i,'lounge-sofa'],
  [/Журнальный столик/i,'lounge-coffee'], [/Торшер|Торшера/i,'lounge-floor-lamp'],
  [/Панно над диваном/i,'lounge-art'], [/Телевизор TCL|кронштейн ARM/i,'kitchen-tv'],
  [/Саундбар|Тумба под ТВ/i,'kitchen-console'], [/Панели за телевизором/i,'kitchen-panel'],
  [/Обувница/i,'entry-bench'], [/Двухстворчатый шкаф/i,'lounge-closet'],
  [/Подсветка зеркала/i,'wc-light'], [/Подвес Maytoni|Лампы Gauss/i,'ceiling-pendant-2'],
  [/Керамогранит Grasaro/i,'floor'], [/Алюминиевый портал|Рулонные шторы/i,'facade']
]

export function sceneTarget(row) {
  const name = row.baseName || row.name
  if (row.seats === 12 && /Журнальный столик/.test(name)) return null
  if (row.zone === 'Столовая') return 'dinner'
  if (row.zone === 'Санузел') {
    if (/ABBER|Ёршик|Держатель бумаги/i.test(name)) return 'wc-toilet'
    if (/Aura|Lemark|Giza/i.test(name)) return 'wc-basin'
    if (/Сити 50/i.test(name)) return 'wc-mirror'
    if (/Полки над/i.test(name)) return 'wc-shelves'
    return null
  }
  return targets.find(([pattern])=>pattern.test(name))?.[1] ||
    (row.zone === 'Очаг' ? 'grill-chamber' : null)
}
