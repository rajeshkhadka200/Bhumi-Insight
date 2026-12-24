import L from "leaflet";

/**
 * A tile layer that, when a tile is missing, shows the matching quarter of the
 * tile one zoom level up (and so on, up to MAX_STEPS levels), scaled to fit.
 * Archived imagery (Esri Wayback) often lacks the closest zoom for older years,
 * which would otherwise leave grey holes.
 */
const MAX_STEPS = 3;

export const FallbackTileLayer = L.TileLayer.extend({
  createTile(coords, done) {
    const tile = L.TileLayer.prototype.createTile.call(this, coords, done);
    tile._origin = { x: coords.x, y: coords.y, z: this._getZoomForUrl() };
    tile._step = 0;
    return tile;
  },

  _tileOnError(done, tile, error) {
    const origin = tile._origin;
    tile._step += 1;
    const z = origin.z - tile._step;
    if (!origin || tile._step > MAX_STEPS || z < 0) {
      L.TileLayer.prototype._tileOnError.call(this, done, tile, error);
      return;
    }
    const scale = 2 ** tile._step;
    const size = this.getTileSize();
    const left = (origin.x % scale) * size.x;
    const top = (origin.y % scale) * size.y;
    Object.assign(tile.style, {
      width: `${size.x * scale}px`,
      height: `${size.y * scale}px`,
      marginLeft: `${-left}px`,
      marginTop: `${-top}px`,
      clipPath: `inset(${top}px ${size.x * (scale - 1) - left}px ${size.y * (scale - 1) - top}px ${left}px)`,
    });
    tile.src = L.Util.template(this._url, {
      ...this.options,
      x: Math.floor(origin.x / scale),
      y: Math.floor(origin.y / scale),
      z,
    });
  },
});
