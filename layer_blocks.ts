namespace Render {
    /**
     * Add another tilemap to the 3D view, on top of the level you already have.
     * @param tilemap the walls of the new layer
     * @param z height of the bottom of its walls above the ground, in pixels; one tile is 16
     */
    //% blockId=rcRender_createLayer
    //% block="3D layer $tilemap at height $z"
    //% tilemap.shadow=tiles_tilemap_editor
    //% z.defl=16
    //% blockSetVariable=myLayer
    //% duplicateShadowOnDrag
    //% group="Layers" weight=100
    export function createLayer(tilemap: tiles.TileMapData, z: number): RaycastLayer {
        const layer = new RaycastLayer(tilemap, z)
        raycastingRender.layers.push(layer)
        return layer
    }

    /**
     * The layer made from the normal tilemap of the scene.
     */
    //% blockId=rcRender_groundLayer
    //% block="ground layer"
    //% group="Layers" weight=90
    export function groundLayer(): RaycastLayer {
        return raycastingRender.ground
    }

    /**
     * Distance to a sprite, in tiles, measured straight into the screen.
     * Negative means the sprite is behind you.
     */
    //% blockId=rcRender_spriteDistance
    //% block="3D distance to $sprite=variables_get(mySprite)"
    //% group="View Info" weight=60
    export function spriteDistance(sprite: Sprite): number {
        return pointDistance(sprite.x, sprite.y)
    }

    /**
     * Screen x of the middle of a sprite in the 3D view, or -1 if it is behind you.
     */
    //% blockId=rcRender_spriteScreenX
    //% block="screen x of $sprite=variables_get(mySprite)"
    //% group="View Info" weight=59
    export function spriteScreenX(sprite: Sprite): number {
        return pointScreenX(sprite.x, sprite.y)
    }

    /**
     * Screen y of the middle of a sprite in the 3D view, or -1 if it is behind you.
     */
    //% blockId=rcRender_spriteScreenY
    //% block="screen y of $sprite=variables_get(mySprite)"
    //% group="View Info" weight=58
    export function spriteScreenY(sprite: Sprite): number {
        const d = spriteDistance(sprite) * 256
        if (d <= 0) return -1
        return raycastingRender.ground.screenY(raycastingRender.getMotionZPosition(sprite) + sprite.height / 2, d)
    }

    /**
     * True if the middle of a sprite is on the screen and no wall of any layer hides it.
     */
    //% blockId=rcRender_canSee
    //% block="can see $sprite=variables_get(mySprite) in 3D"
    //% group="View Info" weight=57
    export function canSee(sprite: Sprite): boolean {
        const x = Math.floor(spriteScreenX(sprite))
        const y = spriteScreenY(sprite)
        if (spriteDistance(sprite) <= 0 || x < 0 || x >= screen.width || y < 0 || y >= screen.height) return false
        const rows = raycastingRender.hiddenRows(x, spriteDistance(sprite) * 256)
        for (let i = 0; i < rows.length; i += 2)
            if (y >= rows[i] && y < rows[i + 1]) return false
        return true
    }

    /**
     * Distance to a map position (in pixels), in tiles, measured straight into the
     * screen. Negative means it is behind you.
     */
    //% blockId=rcRender_pointDistance
    //% block="3D distance to map x $x y $y"
    //% group="View Info" weight=50
    export function pointDistance(x: number, y: number): number {
        const r = raycastingRender
        return ((x - r.sprSelf.x) * r.dirX + (y - r.sprSelf.y) * r.dirY) / r.worldTileSize
    }

    /**
     * Screen x where a map position (in pixels) appears, or -1 if it is behind you.
     */
    //% blockId=rcRender_pointScreenX
    //% block="screen x of map x $x y $y"
    //% group="View Info" weight=49
    export function pointScreenX(x: number, y: number): number {
        const r = raycastingRender
        const depth = pointDistance(x, y)
        if (depth <= 0) return -1
        const side = ((x - r.sprSelf.x) * r.dirY - (y - r.sprSelf.y) * r.dirX) / r.worldTileSize / r.fov
        return screen.width / 2 * (1 - side / depth) - r.swayX
    }
}
