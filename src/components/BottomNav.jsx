import { House, History, ChartNoAxesColumn, Ellipsis } from "lucide-react";

const tabs = { Today: House, History, Insights: ChartNoAxesColumn, More: Ellipsis };

export default function BottomNav({ activePage, onPageChange }) {
  return <nav aria-label="Main navigation"><div>
    {Object.entries(tabs).map(([name, Icon]) =>
      <button key={name} aria-current={activePage === name ? "page" : undefined}
        onClick={() => onPageChange(name)}><Icon size={23}/>{name}</button>)}
  </div></nav>;
}
