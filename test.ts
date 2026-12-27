// Runs only when this repo is opened on its own in MakeCode, not when imported.
function solid(c: number, w = 16): Image {
    const i = image.create(w, w)
    i.fill(c)
    return i
}
function makeMap(w: number, h: number, tileAt: (c: number, r: number) => number): tiles.TileMapData {
    const data = control.createBuffer(4 + w * h)
    data.setNumber(NumberFormat.UInt16LE, 0, w)
    data.setNumber(NumberFormat.UInt16LE, 2, h)
    const walls = image.create(w, h)
    for (let c = 0; c < w; c++) for (let r = 0; r < h; r++) {
        const t = tileAt(c, r)
        data[4 + c + r * w] = t
        if (t) walls.setPixel(c, r, 2)
    }
    return tiles.createTilemap(data, walls, [image.create(16, 16), solid(7), solid(8), solid(9)], TileScale.Sixteen)
}
let failures = 0
function near(name: string, got: number, want: number, tol: number) {
    const ok = Math.abs(got - want) <= tol
    if (!ok) failures++
    console.log((ok ? "ok   " : "FAIL ") + name + " got " + got + " want " + want)
}
function yes(name: string, ok: boolean) { near(name, ok ? 1 : 0, 1, 0) }
// First row, last row and number of pixels of a color in a column of the 3D view
function drawn(x: number, color: number): number[] {
    const s = (Render.raycastingRender as any).tempScreen as Image
    let a = -1, b = -1, n = 0
    for (let y = 0; y < screen.height; y++) if (s.getPixel(x, y) == color) { if (a < 0) a = y; b = y; n++ }
    return [a, b, n]
}
const r = Render.raycastingRender

// 12x12 room with an outer wall (8) and a dividing wall in column 5 (7)
tiles.setCurrentTilemap(makeMap(12, 12, (c, r) => c == 0 || r == 0 || c == 11 || r == 11 ? 2 : c == 5 ? 1 : 0))
Render.moveWithController(0, 0)
const me = Render.getRenderSpriteInstance()
me.setPosition(40, 88)
const front = sprites.create(solid(4, 8), SpriteKind.Enemy)
front.setPosition(64, 92)
const back = sprites.create(solid(5, 8), SpriteKind.Enemy)
back.setPosition(136, 88)
const close = sprites.create(solid(3, 8), SpriteKind.Enemy)
close.setPosition(102, 80)
const behind = sprites.create(solid(6, 8), SpriteKind.Enemy)
behind.setPosition(20, 88)
Render.setViewAngleInDegree(0)
pause(600)

const g = Render.groundLayer()
near("distance ahead", g.wallDistance(80), 2.5, 0.05)
yes("tile ahead", g.wallTile(80).column == 5 && g.wallTile(80).row == 5)
for (const x of [2, 60, 80, 130, 157]) {
    const c = tiles.getTileLocation(5, 5).column == g.wallTile(x).column ? 7 : 8
    near("wall top at " + x, g.wallTop(x), drawn(x, c)[0], 1)
    near("wall bottom at " + x, g.wallBottom(x), drawn(x, c)[1] + 1, 1)
    yes("wall tile at " + x, tiles.tileAtLocationIsWall(g.wallTile(x)))
}
near("sprite distance", Render.spriteDistance(front), 1.5, 0.01)
near("sprite screen x", Render.spriteScreenX(front), 100, 0.5)
yes("sprite drawn at its screen x and y", ((r as any).tempScreen as Image).getPixel(Math.floor(Render.spriteScreenX(front)), Render.spriteScreenY(front)) == 4)
yes("sees sprite in front", Render.canSee(front))
yes("sprite behind me", Render.spriteScreenX(behind) == -1 && !Render.canSee(behind))
yes("on the ground: far wall hidden", drawn(80, 8)[2] == 0)
yes("on the ground: back sprite hidden", drawn(80, 5)[2] == 0 && !Render.canSee(back))

// In the air
Render.setZOffset(me, 24, 0)
pause(200)
yes("in the air: far wall drawn", drawn(80, 8)[2] > 0)
yes("in the air: far wall above near wall", drawn(80, 8)[1] < drawn(80, 7)[0])
yes("in the air: top of back sprite drawn", drawn(80, 5)[2] > 0 && drawn(80, 5)[1] < 90)
yes("in the air: its middle still hidden", !Render.canSee(back))
yes("in the air: sprite right behind the wall hidden", !Render.canSee(close))
near("first wall is still the near one", g.wallDistance(80), 2.5, 0.05)
near("wall top in the air", g.wallTop(80), 60 + 48 * 14 / 16, 1)
Render.setZOffset(me, 40, 0)
pause(200)
yes("higher: all of back sprite drawn", drawn(80, 5)[2] >= 9 && Render.canSee(back))
Render.setZOffset(me, 6, 0)
pause(200)
yes("low hop: still hidden", drawn(80, 5)[2] == 0 && drawn(80, 8)[2] == 0)
// Half hidden: from a bit above the wall only the top of the back sprite shows
Render.setZOffset(back, 0, 0)
Render.setZOffset(me, 14, 0)
back.setPosition(120, 88)
pause(200)
const part = drawn(80, 5), full = 120 / 5 / 2
yes("feet hidden by the wall, rest drawn " + part.join(), part[2] == 0 || (part[2] < full && part[1] < drawn(80, 7)[0]))
Render.setZOffset(back, 12, 0)
pause(200)
yes("raised sprite shows above the wall", drawn(80, 5)[2] > 0)

// A second level: one 3x3 block (9) two tiles up, behind the dividing wall
Render.setZOffset(me, 0, 0)
Render.setZOffset(back, 0, 0)
const up = Render.createLayer(makeMap(3, 3, (c, r) => 3), 32)
up.x = 112
up.y = 64
up.undersideColor = 10
pause(200)
near("layer distance", up.wallDistance(80), 4.5, 0.05)
near("layer top", Math.max(0, up.wallTop(80)), drawn(80, 9)[0], 1)
near("layer bottom", up.wallBottom(80), drawn(80, 9)[1] + 1, 1)
yes("underside below the front", drawn(80, 10)[0] == drawn(80, 9)[1] + 1)
yes("ground wall unchanged", Math.abs(g.wallDistance(80) - 2.5) < 0.05 && drawn(80, 7)[2] > 40)
yes("has wall at", up.hasWallAt(120, 70) && !up.hasWallAt(100, 70))
// Standing under it, then above it
up.x = 24
up.z = 16
pause(200)
yes("ceiling overhead", drawn(80, 10)[0] == 0)
Render.setZOffset(me, 36, 0)
up.topColor = 11
pause(200)
yes("floor underneath", drawn(80, 11)[1] == 119)
yes("ground level still visible past the edge", drawn(80, 7)[2] + drawn(80, 8)[2] > 0)
// Same height as the ground walls, in front of them: drawn by distance
Render.setZOffset(me, 0, 0)
up.z = 0
up.x = 64
pause(200)
yes("layer in front of a ground wall", drawn(80, 7)[2] == 0 && drawn(80, 9)[2] > 60)
up.x = 112
pause(200)
yes("layer behind a ground wall", drawn(80, 9)[2] == 0)
up.remove()
yes("removed", r.layers.length == 1)
Render.setViewAngleInDegree(90)
pause(200)
near("facing down", g.wallDistance(80), 5.5, 0.05)
console.log("DONE failures=" + failures)
game.splash("Raycasting tests", failures + " failed")
