// engal components
import IconComponent from './IconComponent'

/**
 * Component toolbar with search, grid/list switch, sorting and thumbnail size
 */
export default function ToolbarComponent({ info, search, onSearch, searchPlaceholder, sortModes, view, onViewChange }) {
    return (
        <div className="toolbar">
            <span className="toolbar-info">{info}</span>

            {/* search input */}
            <label className="search-field">
                <IconComponent name="search" size={16}/>
                <input
                    type="search"
                    value={search}
                    placeholder={searchPlaceholder}
                    aria-label={searchPlaceholder}
                    onChange={(event) => onSearch(event.target.value)}
                />
            </label>

            {/* grid/list switch */}
            <button
                type="button"
                className={`icon-button ${view.grid ? 'active' : ''}`}
                onClick={() => onViewChange({ grid: true })}
                aria-pressed={view.grid}
                aria-label="Grid"
                title="Grid"
            >
                <IconComponent name="grid"/>
            </button>
            <button
                type="button"
                className={`icon-button ${view.grid ? '' : 'active'}`}
                onClick={() => onViewChange({ grid: false })}
                aria-pressed={!view.grid}
                aria-label="List"
                title="List"
            >
                <IconComponent name="list"/>
            </button>

            {/* sort mode */}
            <label className="sort-field" title="Sort by">
                <IconComponent name="sort" size={18}/>
                <select value={view.sort} aria-label="Sort by" onChange={(event) => onViewChange({ sort: event.target.value })}>
                    {Object.entries(sortModes).map(([mode, label]) => (
                        <option key={mode} value={mode}>{label}</option>
                    ))}
                </select>
            </label>

            {/* thumbnail size */}
            {view.grid &&
                <input
                    type="range"
                    className="slider thumb-size"
                    min="110"
                    max="420"
                    step="10"
                    value={view.thumbSize}
                    style={{ '--value': `${(view.thumbSize - 110) / 3.1}%` }}
                    onChange={(event) => onViewChange({ thumbSize: Number(event.target.value) })}
                    aria-label="Thumbnail size"
                    title="Thumbnail size"
                />
            }
        </div>
    )
}
