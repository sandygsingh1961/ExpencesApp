// An item's picture when it has one, otherwise its icon.
export default function Avatar({ item, small = false }) {
  return item.image
    ? <img className={`vimg${small ? ' small' : ''}`} src={item.image} alt="" />
    : <span>{item.icon}</span>;
}
