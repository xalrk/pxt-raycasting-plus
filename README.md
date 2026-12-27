# Raycasting Plus

A first-person 3D view for MakeCode Arcade, drawn from a normal tilemap. It is a fork of
[pxt-raycasting](https://github.com/AqeeAqee/pxt-raycasting) by Aqee Li with three additions:

- **Jumping looks right.** When you are higher than a wall, you see its top and whatever stands behind it.
- **Levels stack.** Every extra tilemap is its own object, with its own position, height, and wall height.
- **You can ask what is on the screen.** There are blocks for wall distance, wall position, and sprite visibility.

## Import it

This extension replaces pxt-raycasting, so remove that one from your project first. All of its blocks are still here
under the same names, and a game made with it keeps working.

In MakeCode Arcade, open your project, choose **Extensions**, paste this address into the search box, and pick the
result:

```
https://github.com/xalrk/pxt-raycasting-plus
```

## Layers

The tilemap of the scene is the **ground layer**. Add more with **3D layer (tilemap) at height**, where the height is in
pixels and one tile is 16:

```typescript
let upstairs = Render.createLayer(tilemap`level2`, 32)
upstairs.wallHeight = 0.5
upstairs.x = 64
```

Only tiles marked as walls are drawn, and each becomes a solid block. A layer with a small wall height works as a floor
or a bridge. Its x, y, and height can change while the game runs, which makes moving platforms and doors.

Sprites bump into the walls of the ground layer only. For the other layers, use **has wall at x y** to decide what
should happen.

## View Info

Screen x runs from 0 (left) to 159 (right), and 80 is straight ahead. Distances are in tiles, measured straight into the
screen, and come from the last frame drawn.

| Block | What it gives you |
| --- | --- |
| wall distance at screen x | how far the first wall in that column is, 0 if there is none |
| wall top y, wall bottom y at screen x | where that wall starts and ends on the screen |
| wall tile at screen x | its column and row in the tilemap |
| 3D distance to sprite | how far the sprite is, negative if it is behind you |
| screen x, screen y of sprite | where its middle appears, or -1 if it is behind you |
| can see sprite in 3D | whether its middle is on the screen with no wall in front |
| 3D distance to map x y, screen x of map x y | the same for any point on the tilemap, in pixels |

## Tests

Open this repository as a project in MakeCode and press play. `test.ts` runs on its own and shows the number of failures.
