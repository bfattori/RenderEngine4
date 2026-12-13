# RenderEngine4 Sprite Sheet

A sprite sheet is a JSON file that describes the layout of sprites in a single bitmap image. The sprite sheet is identified by the property `spriteSheet` (boolean, true) and the `version` number to allow for future updates. There are two sections in a sprite sheet: 

- `bitmap` describing the underlying image
- `sprites` defining the sprites in the sheet

### Basic Sprite Sheet Format
```json
{
  "spriteSheet": true,
  "version": 1,
  "bitmap": {
    ...
  },
  "sprites": {
    ...
  }
}
```

## The "bitmap" Section
The source "bitmap" defines the location of the `image` file and the `width` and `height` of that bitmap.

```json
{
  ...
  
  "bitmap": {
    "image": "./images/tiles/smbtiles.png",
    "width": 320, 
    "height": 320
  },

  ...
}
```

## The "sprites" Section
Each sprite has a unique name as the property of the `sprites` object. The sprites in the sheet are defined by their `size` (dimensions), `origin` point, and one or more `states`. Dimensions are the `[X, Y]` size of of the sprite for _all states_, and the `origin` is the `[X, Y]` center of rotation for the sprite. 

```json
{
  ...
  
  "sprites": {
    "mario": {
      "size": [32, 32],
      "origin": [16, 16],
      "states": {
        ...
      }
    },

    ...
  }
}
```

### The "states" Section of a Sprite

A state is either a 2-element array (single bitmap image) or a 6-element array (an animation). When only one state exists, it is called the `"default"` state. For multi-state sprites, each state has its own _unique name_.

```json
{
  ...

  "sprites": {
    "mario": {
      ...
      "states": {
        "stand": [0, 0],
        "walk": [32, 0, 3, 10, "loop", "easeinout"],
        ...
      }
    },
    ...
  }
}
```

### 2-element Array (single frame animation)
The first two elements define the "animation-offset" in the bitmap as an X and Y offset where the top-left of the _first_ frame is located in the underlying bitmap. The frame box for a single-frame sprite is defined by the top-left `[animation-offset-X, animation-offset-Y]` and the bottom-right `[animation-offset-X + sprite-dimension-X, animation-offset-Y + sprite-dimension-Y]`. When used in the engine, _only the single frame_ is ever displayed when the sprite is rendered.

### 6-element Array (multi-frame animation)
The first two elements define the "animation-offset" in the bitmap as an X and Y offset where the top-left of the _first_ frame is located in the underlying bitmap. The next element defines the number of sequential frames in the bitmap horizontally to the right of the offset by the width of the sprite. The next element is the time per frame (in frames per second) to display it before moving to the next frame in the animation. The fifth element is the type of animation with the last element being the type of easing to use.

Each frame's box, of a multi-frame animation, is the defined by its top-left `[animation-offset-X + (frame-number * sprite-dimension-X), animation-offset-Y]` and the bottom-right `[animation-offset-X + (frame-number * sprite-dimension-X) + sprite-dimension-X, animation-offset-Y + sprite-dimension-Y]`. Sprite animations _never wrap_ at the right boundary of the bitmap image.

### Animation Types
There are 4 types of animation:

1. `STATIC` - Static means one frame and is used for single-frame animations. It is essentially a tile.
2. `LOOP` - The animation plays from the first frame to the last and repeats starting from the first frame.
3. `BOUNCE` - The animation plays from the first frame to the last, then reverses to play back to the first frame, then repeats.
4. `ONCE` - The animation plays once and stops on the last frame.

### Animation Easing Types
There are 4 types of easing for animation playback:

1. `LINEAR` - The animation plays from the first to last frame at the same frame rate defined for the animation.
2. `EASEIN` - The animation ramps up from zero to the frames per second over the animation length (number of frames). Each subsequent repetition of the animation uses the defined frames per second until stopped.
3. `EASEOUT` - The animation plays at the defined frames per second, but when the animation is stopped it ramps down over the number of frames to zero and stops on the last frame.
4. `EASEINOUT` - The animation performs the `EASEIN` when the animation starts and `EASEOUT` when the animation stops.

# An Example Complete Sprite Sheet

```json
{
  "spriteSheet": true,
  "version": 1,
  "bitmap": {
    "image": "./images/tiles/smbtiles.png",
    "width": 320, 
    "height": 320
  },
  "sprites": {
    "mario": {
      "size": [32, 32],
      "origin": [16, 16],
      "states": {
        "stand": [0, 0],
        "walk": [32, 0, 3, 10, "loop", "easeinout"],
        "jump": [0, 32],
        "skid": [32, 32],
        "die": [128, 32]
      }
    },
    "super": {
      "size": [32, 64],
      "origin": [16, 32],
      "states": {
        "stand": [0, 64],
        "walk": [32, 64, 3, 6, "loop", "easeinout"],
        "jump": [0, 128],
        "skid": [32, 128],
        "duck": [128, 128]
      }
    },
    "goomba": {
      "size": [32, 32],
      "origin": [16, 16],
      "states": {
        "default": [256, 96, 2, 2, "loop", "linear"]
      }
    },
    "green_koopa": {
      "size": [32, 64],
      "origin": [16, 32],
      "states": {
        "default": [0, 192, 2, 2, "loop", "linear"]
      }
    },
    "red_koopa": {
      "size": [32, 64],
      "origin": [16, 32],
      "states": {
        "default": [96, 192, 2, 2, "loop", "linear"]
      }
    },
    "green_shell": {
      "size": [32, 32],
      "origin": [16, 16],
      "states": {
        "default": [64, 192]
      }
    },
    "red_shell": {
      "size": [32, 32],
      "origin": [16, 16],
      "states": {
        "default": [64, 224]
      }
    },
    "coin": {
      "size": [32, 32],
      "origin": [16, 16],
      "states": {
        "default": [128, 0, 4, 10, "loop", "linear"]
      }
    },
    "q_block": {
      "size": [32, 32],
      "origin": [16, 16],
      "states": {
        "default": [160, 33, 3, 10, "bounce", "linear"]
      }
    },
    "brick": {
      "size": [32, 32],
      "origin": [16, 16],
      "states": {
        "default": [160, 96]
      }
    },
    "mushroom": {
      "size": [32, 32],
      "origin": [16, 16],
      "states": {
        "default": [160, 64]
      }
    },
    "princess": {
      "size": [32, 64],
      "origin": [16, 32],
      "states": {
        "default": [128, 64]
      }
    }
  }
}
```