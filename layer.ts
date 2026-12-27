namespace Render {
    // Nearest distance used for drawing (1/16 tile), so sizes stay in range
    const NEAR = 16
    const SH_HALF = screen.height / 2

    /**
     * One level of the 3D world: a tilemap placed at a position and height.
     */
    //% blockNamespace=Render color=#03AA74
    export class RaycastLayer {
        /** Where the left edge of the tilemap is, in pixels */
        //% group="Layers" blockSetVariable="myLayer"
        //% blockCombine block="x" weight=80
        x: number = 0
        /** Where the top edge of the tilemap is, in pixels */
        //% group="Layers" blockSetVariable="myLayer"
        //% blockCombine block="y" weight=80
        y: number = 0
        /** Height of the bottom of the walls above the ground, in pixels */
        //% group="Layers" blockSetVariable="myLayer"
        //% blockCombine block="height off ground" weight=80
        z: number
        /** How tall the walls are, in tiles */
        //% group="Layers" blockSetVariable="myLayer"
        //% blockCombine block="wall height" weight=80
        wallHeight: number = 1
        /** Color of the tops of the walls, 0 to match the wall picture */
        //% group="Layers" blockSetVariable="myLayer"
        //% blockCombine block="top color" weight=80
        topColor: number = 0
        /** Color of the undersides of the walls, 0 to match the wall picture */
        //% group="Layers" blockSetVariable="myLayer"
        //% blockCombine block="underside color" weight=80
        undersideColor: number = 0

        map: tiles.TileMapData

        // What each screen column saw in the last frame. dist is the first wall
        // (0 = none). The cells are every wall tile the ray crossed, near to far;
        // column x owns cells colStart[x] up to colStart[x + 1].
        // Distances are in ground tiles * 256.
        dist: number[] = []
        colStart: number[] = []
        cellNear: number[] = []
        cellFar: number[] = []
        cellTile: number[] = []
        cellTexX: number[] = [] // -1 when the front is hidden by the wall before it
        cursor: number = 0 // used while drawing

        // Copied from the renderer each frame
        eye: number = 0
        zoom: number = 1

        private textures: Image[]
        private mainColors: number[] = []
        private mainColorOf: Image[] = []

        constructor(map: tiles.TileMapData, z: number) {
            this.map = map
            this.z = z
        }

        get tileSize(): number {
            return this.map ? 1 << this.map.scale : 16
        }

        /** Height of the top of the walls, in pixels */
        get top(): number {
            return this.z + this.wallHeight * this.tileSize
        }

        /** Screen y of a height (pixels off the ground) at a distance */
        screenY(z: number, dist: number): number {
            return Math.floor(SH_HALF + this.zoom / dist * (this.eye - z))
        }

        /** How far the eye is above or below this layer, 0 when level with it */
        eyeGap(): number {
            if (this.eye >= this.top) return this.eye - this.top + 0.001
            if (this.eye <= this.z) return this.z - this.eye + 0.001
            return 0
        }

        /**
         * Send one ray per screen column through the tilemap and remember every
         * wall tile it crosses. Based on https://lodev.org/cgtutor/raycasting.html
         */
        cast(r: RayCastingRender, worldTile: number) {
            this.eye = r.viewZPos / 256
            this.zoom = r.pixelsPerTile * 256 / worldTile
            let n = 0
            const map = this.map
            const SW = screen.width
            if (!map) {
                for (let x = 0; x <= SW; x++) this.colStart[x] = this.dist[x] = 0
                return
            }
            const data = (map as any).data as Buffer
            this.textures = map.getTileset()
            const mapW = map.width, mapH = map.height
            const size = this.tileSize
            const unit = size / worldTile
            const selfX = Math.floor((r.sprSelf.x - this.x) * 256 / size)
            const selfY = Math.floor((r.sprSelf.y - this.y) * 256 / size)
            // Level with the walls, the first wall hides all the others in this layer.
            // From above or below, the ray has to go on to the edge of the map.
            const level = this.eyeGap() == 0

            for (let x = 0; x < SW; x++) {
                this.colStart[x] = n
                this.dist[x] = 0
                let rayDirX = r.rayX(x)
                let rayDirY = r.rayY(x)
                // avoid division by zero
                if (rayDirX == 0) rayDirX = 1
                if (rayDirY == 0) rayDirY = 1

                let mapX = selfX >> 8
                let mapY = selfY >> 8
                const deltaX = Math.abs(Math.idiv(65536, rayDirX))
                const deltaY = Math.abs(Math.idiv(65536, rayDirY))
                const stepX = rayDirX < 0 ? -1 : 1
                const stepY = rayDirY < 0 ? -1 : 1
                let sideX = (rayDirX < 0 ? selfX - (mapX << 8) : (mapX << 8) + 256 - selfX) * deltaX >> 8
                let sideY = (rayDirY < 0 ? selfY - (mapY << 8) : (mapY << 8) + 256 - selfY) * deltaY >> 8

                let inWall = false
                if (!level && !map.isOutsideMap(mapX, mapY) && map.isWall(mapX, mapY)) {
                    // standing over or under a wall tile
                    this.cellNear[n] = this.cellFar[n] = NEAR
                    this.cellTile[n] = data[4 + mapX + mapY * mapW]
                    this.cellTexX[n] = -1
                    n++
                    inWall = true
                }

                while (true) {
                    let d = 0
                    let hit = 0
                    if (sideX < sideY) {
                        sideX += deltaX
                        mapX += stepX
                        d = Math.idiv((mapX << 8) - selfX + (stepX < 0 ? 256 : 0) << 8, rayDirX)
                        hit = selfY + (d * rayDirY >> 8)
                    } else {
                        sideY += deltaY
                        mapY += stepY
                        d = Math.idiv((mapY << 8) - selfY + (stepY < 0 ? 256 : 0) << 8, rayDirY)
                        hit = selfX + (d * rayDirX >> 8)
                    }
                    d = Math.max(NEAR, d * unit)
                    if (inWall) this.cellFar[n - 1] = d

                    if (mapX < 0 || mapX >= mapW || mapY < 0 || mapY >= mapH) {
                        inWall = false
                        // Stop once the map is behind the ray
                        if ((stepX < 0 ? mapX < 0 : mapX >= mapW) || (stepY < 0 ? mapY < 0 : mapY >= mapH))
                            break
                        continue
                    }
                    if (!map.isWall(mapX, mapY)) {
                        inWall = false
                        continue
                    }
                    const tile = data[4 + mapX + mapY * mapW]
                    const tex = this.textures[tile]
                    this.cellNear[n] = this.cellFar[n] = d
                    this.cellTile[n] = tile
                    this.cellTexX[n] = inWall || !tex ? -1 : (hit & 255) * tex.width >> 8
                    n++
                    if (!inWall && !this.dist[x]) this.dist[x] = d
                    inWall = true
                    if (level) break
                }
            }
            this.colStart[SW] = n
        }

        /** Draw one wall tile of a screen column: its top or underside, then its front */
        drawCell(target: Image, x: number, i: number) {
            const tex = this.textures[this.cellTile[i]]
            if (!tex) return
            const near = this.cellNear[i]
            const top = this.screenY(this.top, near)
            const bottom = this.screenY(this.z, near)
            if (this.eye >= this.top)
                this.fill(target, x, this.screenY(this.top, this.cellFar[i]), top, this.topColor || this.mainColor(i, tex))
            else if (this.eye <= this.z)
                this.fill(target, x, bottom, this.screenY(this.z, this.cellFar[i]), this.undersideColor || this.mainColor(i, tex))
            if (this.cellTexX[i] >= 0 && this.wallHeight > 0 && top < screen.height && bottom >= 0)
                target.blitRow(x, top, tex, this.cellTexX[i], Math.max(1, bottom - top))
        }

        private fill(target: Image, x: number, y0: number, y1: number, color: number) {
            y0 = Math.max(0, y0)
            y1 = Math.min(screen.height, y1)
            if (y1 > y0) target.fillRect(x, y0, 1, y1 - y0, color)
        }

        // The most common color of a tile picture
        private mainColor(i: number, tex: Image): number {
            const tile = this.cellTile[i]
            if (this.mainColorOf[tile] !== tex) {
                const counts: number[] = []
                for (let c = 0; c < 16; c++) counts.push(0)
                for (let px = 0; px < tex.width; px++)
                    for (let py = 0; py < tex.height; py++)
                        counts[tex.getPixel(px, py)]++
                let best = 1
                for (let c = 2; c < 16; c++) if (counts[c] > counts[best]) best = c
                this.mainColorOf[tile] = tex
                this.mainColors[tile] = best
            }
            return this.mainColors[tile]
        }

        /**
         * Add the screen rows of column x that this layer hides from something at
         * the given distance, as pairs of first row and row after the last.
         */
        hiddenRows(x: number, dist: number, rows: number[]) {
            const end = this.colStart[x + 1]
            for (let i = this.colStart[x]; i < end; i++) {
                const near = this.cellNear[i]
                if (near >= dist) return
                const far = Math.min(dist, this.cellFar[i])
                rows.push(this.screenY(this.top, this.eye >= this.top ? far : near))
                rows.push(this.screenY(this.z, this.eye <= this.z ? far : near))
            }
        }

        /**
         * Distance to the first wall in a screen column, in tiles, measured straight
         * into the screen. Column 80 is straight ahead. 0 means there is no wall.
         */
        //% blockId=rcLayer_wallDistance
        //% block="wall distance at screen x $x in $this"
        //% this.shadow=rcRender_groundLayer
        //% x.defl=80 x.min=0 x.max=159
        //% group="View Info" weight=100
        wallDistance(x: number): number {
            return (this.dist[x | 0] || 0) / 256
        }

        /**
         * Screen y of the top of the first wall in a screen column. Negative when the
         * wall reaches past the top of the screen, and -1 when there is no wall.
         */
        //% blockId=rcLayer_wallTop
        //% block="wall top y at screen x $x in $this"
        //% this.shadow=rcRender_groundLayer
        //% x.defl=80 x.min=0 x.max=159
        //% group="View Info" weight=99
        wallTop(x: number): number {
            const d = this.dist[x | 0]
            return d ? this.screenY(this.top, d) : -1
        }

        /**
         * Screen y of the bottom of the first wall in a screen column, -1 when there is no wall.
         */
        //% blockId=rcLayer_wallBottom
        //% block="wall bottom y at screen x $x in $this"
        //% this.shadow=rcRender_groundLayer
        //% x.defl=80 x.min=0 x.max=159
        //% group="View Info" weight=98
        wallBottom(x: number): number {
            const d = this.dist[x | 0]
            return d ? this.screenY(this.z, d) : -1
        }

        /**
         * The tilemap location (column and row in this layer) of the first wall in a screen column.
         */
        //% blockId=rcLayer_wallTile
        //% block="wall tile at screen x $x in $this"
        //% this.shadow=rcRender_groundLayer
        //% x.defl=80 x.min=0 x.max=159
        //% group="View Info" weight=97
        wallTile(x: number): tiles.Location {
            const r = raycastingRender
            // a little past the surface, so the point is inside the tile
            const d = (this.wallDistance(x) + 0.02) * r.worldTileSize / 256
            const px = r.sprSelf.x - this.x + d * r.rayX(x | 0)
            const py = r.sprSelf.y - this.y + d * r.rayY(x | 0)
            return tiles.getTileLocation(Math.floor(px / this.tileSize), Math.floor(py / this.tileSize))
        }

        /**
         * True if this layer has a wall at a map position, in pixels.
         */
        //% blockId=rcLayer_hasWallAt
        //% block="$this has wall at x $x y $y"
        //% this.shadow=variables_get this.defl=myLayer
        //% group="Layers" weight=70
        hasWallAt(x: number, y: number): boolean {
            const col = Math.floor((x - this.x) / this.tileSize)
            const row = Math.floor((y - this.y) / this.tileSize)
            return !!this.map && !this.map.isOutsideMap(col, row) && this.map.isWall(col, row)
        }

        /**
         * Take this layer out of the 3D view.
         */
        //% blockId=rcLayer_remove
        //% block="remove $this"
        //% this.shadow=variables_get this.defl=myLayer
        //% group="Layers" weight=60
        remove() {
            if (this !== raycastingRender.ground)
                raycastingRender.layers.removeElement(this)
        }
    }
}
