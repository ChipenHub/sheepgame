import { _decorator, Component, Node, Vec3, tween, director, Prefab, instantiate, SpriteFrame, Sprite, UITransform } from 'cc';
import { BlockItem } from './BlockItem';
import { AudioManager } from './AudioManager';
const { ccclass, property } = _decorator;

@ccclass('GameManager')
export class GameManager extends Component {

    static instance: GameManager = null;

    // ── 场景节点引用 ─────────────────────────────────────────
    // blockSpawnCenter 放在屏幕中央偏上一点（弧形会在其下方展开）
    @property(Node)
    blockSpawnCenter: Node = null;

    @property(Node)
    slotCenter: Node = null;

    @property(Node)
    gameOverPanel: Node = null;

    @property(Node)
    winPanel: Node = null;

    // ── 方块资源 ─────────────────────────────────────────────
    @property(Prefab)
    blockPrefab: Prefab = null;

    @property([SpriteFrame])
    blockSprites: SpriteFrame[] = [];

    // ── 关卡参数 ─────────────────────────────────────────────
    @property
    blockSize: number = 100;

    @property
    slotSpacing: number = 108;

    // 每种类型出现次数（3 的倍数）
    // 48 → 总计 672 块，弧各 ~201 块（N≈67 位置，步距~5.5px，重合率≈94%）
    @property
    blocksPerType: number = 1000;

    // ── 运行时数据 ───────────────────────────────────────────
    private _slotWorldPos: Vec3[] = [];
    private _slotItems: BlockItem[] = [];
    private _allBlocks: BlockItem[] = [];

    onLoad() {
        GameManager.instance = this;
    }

    start() {
        if (this.gameOverPanel) this.gameOverPanel.active = false;
        if (this.winPanel)      this.winPanel.active      = false;

        const sc = this.slotCenter.getWorldPosition();
        for (let i = 0; i < 7; i++) {
            this._slotWorldPos.push(new Vec3(
                sc.x + (i - 3) * this.slotSpacing,
                sc.y, sc.z
            ));
        }

        this.generateLevel();
    }

    // ════════════════════════════════════════════════════════
    //  关卡生成
    // ════════════════════════════════════════════════════════

    private generateLevel() {
        const bs     = this.blockSize;
        const origin = this.blockSpawnCenter.getWorldPosition();
        const typeCount = Math.min(this.blockSprites.length, 14);

        const types: number[] = [];
        for (let t = 0; t < typeCount; t++) {
            for (let k = 0; k < this.blocksPerType; k++) types.push(t);
        }
        this.shuffle(types);

        // 两侧各 30%，中心拿剩余全部（约 40%）
        const arcCount    = Math.floor(types.length * 0.30);
        const centerCount = types.length - arcCount * 2;

        const centerTypes = types.splice(0, centerCount);
        const leftTypes   = types.splice(0, arcCount);
        const rightTypes  = types;

        this.spawnCenterCluster(origin, bs, centerTypes);

        // 左弧 238°→268°（30° 跨度，R=7×bs，最左点 x≈origin.x-370，不超出屏幕）
        //   pos=N-1 在 268°（靠中心底部）= 堆顶
        // 右弧 302°→272°（对称，pos=N-1 在 272°）= 堆顶朝中心
        this.spawnArcCluster(origin, bs, leftTypes,  238, 268);
        this.spawnArcCluster(origin, bs, rightTypes, 302, 272);

        this.refreshBlockedState();
    }

    // ── 中心密集随机堆叠（3 层）────────────────────────────
    // 底层铺到 4×bs 半径（400px），上层逐渐收拢，弧线在 7×bs 之外不会重叠
    private spawnCenterCluster(origin: Vec3, bs: number, types: number[]) {
        const layerCount = 3;
        const perLayer   = Math.ceil(types.length / layerCount);
        const maxRadii   = [4.0 * bs, 3.0 * bs, 2.0 * bs];

        for (let layer = 0; layer < layerCount; layer++) {
            const maxR  = maxRadii[layer];
            const slice = types.slice(layer * perLayer, (layer + 1) * perLayer);
            for (const type of slice) {
                const angle = Math.random() * Math.PI * 2;
                // sqrt 均匀化：避免方块全挤在圆心
                const dist = Math.sqrt(Math.random()) * maxR;
                this.spawnBlock(type, layer, new Vec3(
                    origin.x + Math.cos(angle) * dist,
                    origin.y + Math.sin(angle) * dist,
                    0
                ));
            }
        }
    }

    // ── 扑克牌弧形堆叠 ──────────────────────────────────────
    // 结构：整段弧 = 一叠展开的牌
    //   - N 个位置沿弧分布，相邻位置间距 ≈ bs×9%（只露出一条细边）
    //   - 每个位置叠 arcLayers 张（同坐标，layerIndex 不同）
    //   - layerIndex = pos * arcLayers + layer
    //     → pos 越大（越靠近 endAngleDeg 端）layerIndex 越高 → 该端为堆顶
    //   - 调用时令 endAngleDeg 为靠近屏幕中心的一端，堆顶自然朝中心
    private spawnArcCluster(
        origin: Vec3, bs: number, types: number[],
        startAngleDeg: number, endAngleDeg: number
    ) {
        const arcLayers = 3;
        const N         = Math.floor(types.length / arcLayers); // 弧上位置数
        // R=7×bs：曲率大幅降低；30° 跨度下弧长≈366px，N≈67 时步距≈5.5px（重合度94%）
        // 相比 center maxR=4×bs，弧线与中心区域距离 ≥ 300px，无空间重叠 → 不会误触发遮挡
        const arcRadius = 7.0 * bs;

        for (let pos = 0; pos < N; pos++) {
            const t        = N === 1 ? 0.5 : pos / (N - 1);
            const angleDeg = startAngleDeg + t * (endAngleDeg - startAngleDeg);
            const angleRad = angleDeg * (Math.PI / 180);

            const x = origin.x + Math.cos(angleRad) * arcRadius;
            const y = origin.y + Math.sin(angleRad) * arcRadius;

            for (let layer = 0; layer < arcLayers; layer++) {
                const typeIdx = pos * arcLayers + layer;
                if (typeIdx >= types.length) break;

                // pos 越大 → layerIndex 越高 → 越靠 endAngleDeg（中心）端 = 堆顶
                this.spawnBlock(types[typeIdx], pos * arcLayers + layer, new Vec3(x, y, 0));
            }
        }
    }

    // ── 实例化单个方块 ───────────────────────────────────────
    private spawnBlock(type: number, layer: number, worldPos: Vec3) {
        const node = instantiate(this.blockPrefab);
        node.setParent(this.blockSpawnCenter.parent);
        node.setWorldPosition(worldPos);

        const tf = node.getComponent(UITransform);
        if (tf) tf.setContentSize(this.blockSize, this.blockSize);

        const item = node.getComponent(BlockItem);
        item.blockType  = type;
        item.layerIndex = layer;

        const sp = node.getComponent(Sprite);
        if (sp && this.blockSprites[type]) sp.spriteFrame = this.blockSprites[type];

        this._allBlocks.push(item);
    }

    // ════════════════════════════════════════════════════════
    //  游戏逻辑
    // ════════════════════════════════════════════════════════

    onBlockClicked(block: BlockItem) {
        if (this._slotItems.length >= 7) return;

        AudioManager.instance?.playClickBlock();

        block.isInSlot = true;
        block.setBlocked(false);

        const insertIdx = this.findInsertIndex(block.blockType);
        this._slotItems.splice(insertIdx, 0, block);

        block.node.setParent(this.node);
        tween(block.node)
            .to(0.15, { worldPosition: this._slotWorldPos[insertIdx] }, { easing: 'sineOut' })
            .call(() => {
                this.updateSlotDisplay();
                this.refreshBlockedState();
                this.checkMatch(block.blockType);
            })
            .start();
    }

    private findInsertIndex(type: number): number {
        let lastSame = -1;
        for (let i = 0; i < this._slotItems.length; i++) {
            if (this._slotItems[i].blockType === type) lastSame = i;
        }
        return lastSame >= 0 ? lastSame + 1 : this._slotItems.length;
    }

    private updateSlotDisplay() {
        for (let i = 0; i < this._slotItems.length; i++) {
            tween(this._slotItems[i].node)
                .to(0.1, { worldPosition: this._slotWorldPos[i] })
                .start();
        }
    }

    private checkMatch(type: number) {
        const matched = this._slotItems
            .map((item, i) => ({ item, i }))
            .filter(({ item }) => item.blockType === type);

        if (matched.length < 3) {
            if (this._slotItems.length >= 7) this.onGameOver();
            return;
        }

        for (const { i } of matched.slice(0, 3).sort((a, b) => b.i - a.i)) {
            const removed = this._slotItems[i];
            this._allBlocks = this._allBlocks.filter(b => b !== removed);
            removed.node.destroy();
            this._slotItems.splice(i, 1);
        }

        AudioManager.instance?.playGetScore();

        this.scheduleOnce(() => {
            this.updateSlotDisplay();
            this._allBlocks = this._allBlocks.filter(b => b?.node?.isValid);
            const remaining = this._allBlocks.filter(b => !b.isInSlot);
            if (remaining.length === 0 && this._slotItems.length === 0) this.onWin();
        }, 0.15);
    }

    // ════════════════════════════════════════════════════════
    //  遮挡检测
    //  用世界坐标 + blockSize 计算，不依赖 UITransform
    //  上层方块覆盖下层超过 20% → 不可点击
    // ════════════════════════════════════════════════════════

    refreshBlockedState() {
        const active = this._allBlocks.filter(b => b?.node?.isValid && !b.isInSlot);
        for (const block of active) {
            const blocked = active.some(other =>
                other !== block &&
                other.layerIndex > block.layerIndex &&
                this.coverageRatio(block, other) > 0.1   // 10% 即锁定
            );
            block.setBlocked(blocked);
        }
    }

    private coverageRatio(lower: BlockItem, upper: BlockItem): number {
        const bs = this.blockSize;
        const lp = lower.node.getWorldPosition();
        const up = upper.node.getWorldPosition();
        const dx = Math.abs(lp.x - up.x);
        const dy = Math.abs(lp.y - up.y);
        if (dx >= bs || dy >= bs) return 0;
        return ((bs - dx) * (bs - dy)) / (bs * bs);
    }

    // ── 胜负 ─────────────────────────────────────────────────
    private onGameOver() {
        AudioManager.instance?.playGameOver();
        if (this.gameOverPanel) this.gameOverPanel.active = true;
    }

    private onWin() {
        if (this.winPanel) this.winPanel.active = true;
    }

    onRestartClick() {
        director.loadScene(director.getScene().name);
    }

    private shuffle(arr: number[]) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
    }
}
