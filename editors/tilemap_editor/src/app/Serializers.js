

export default class MapSerializers {
  static #editor;

  static set editor(mapEditor) {
    MapSerializers.#editor = mapEditor;
  }

  static get editor() {
    return MapSerializers.#editor;
  }

  static get(serializerType) {
    switch (serializerType) {
      case 'overhead':
        return OverheadMap;
      case 'platformer':
        return PlatformerMap;
      case 'isometric':
        return IsometricMap;
      default:
        throw new Error('Unknown serializer type');
    }
  }
}

class OverheadMap {
  static resolveLayout(worldWidth, worldHeight, layout) {

  }

  static generateLayout(worldWidth, worldHeight, world) {
    const layout = {};
    for (let y = 0; y < worldHeight; y++) {
      for (let x = 0; x < worldWidth; x++) {
        const tile = world[y][x];
        if (!tile) continue;
        // Only record anchors (top-left cell of each tile instance).
        const left = MapSerializers.editor.getTileAt(x - 1, y);
        const above = MapSerializers.editor.getTileAt(x, y - 1);
        if (left === tile || above === tile) continue;
        (layout[tile.name] ||= []).push([x, y]);
      }
    }
    return layout;
  }
}

class PlatformerMap {
  static resolveLayout(layout, worldWidth, worldHeight, world, tileResolver) {
    Object.keys(layout).forEach(tileId => {
      const tile = tileResolver(tileId);
      if (!tile) return;

      const hRuns = layout[tileId].horiz;
      hRuns.forEach(run => {
        for (let x = run[0]; x < run[0] + run[2]; x++) {
          world[run[1]][x] = tile;
        }
      });
    });
  }

  static generateLayout(worldWidth, worldHeight, world) {
    const tiles = {};

    // determine the tiles in use and record horizontal runs
    for (let y = 0; y < worldHeight; y++) {
      let lastTile = null;
      let curEntry = [0, 0, 0];
      for (let x = 0; x < worldWidth; x++) {
        if (!world[y][x]) continue;

        let curTile = world[y][x].id;
        const keys = Array.from(Object.keys(tiles));
        if (lastTile !== curTile) {
          lastTile = curTile;
          curEntry = [x, y, 1];

          if (!keys.includes(curTile)) {
            tiles[curTile] = {
              horiz: [curEntry]
            };
          } else {
            tiles[curTile].horiz.push(curEntry);
          }
        } else {
          curEntry[2]++;
        }
      }
    }

    // go through all the tile types and find rotated runs
    // ... (tiles with a rotation assigned)

    return tiles;
  }
}

class IsometricMap {
  static resolveLayout(worldWidth, worldHeight, layout) {

  }

  static generateLayout(worldWidth, worldHeight, world) {
    const layout = {};
    for (let y = 0; y < worldHeight; y++) {
      for (let x = 0; x < worldWidth; x++) {
        const tile = world[y][x];
        if (!tile) continue;
        // Only record anchors (top-left cell of each tile instance).
        const left = MapSerializers.editor.getTileAt(x - 1, y);
        const above = MapSerializers.editor.getTileAt(x, y - 1);
        if (left === tile || above === tile) continue;
        (layout[tile.name] ||= []).push([x, y]);
      }
    }
    return layout;
  }
}