import { _decorator, Component, Sprite, Color, UITransform, Rect } from 'cc';
const { ccclass } = _decorator;

@ccclass('BlockItem')
export class BlockItem extends Component {

    blockType: number = 0;
    layerIndex: number = 0;
    isBlocked: boolean = false;
    isInSlot: boolean = false;

    onLoad() {
        this.node.on('touch-end', this.onTap, this);
    }

    private onTap() {
        if (this.isBlocked || this.isInSlot) return;
        GameManager.instance?.onBlockClicked(this);
    }

    setBlocked(blocked: boolean) {
        this.isBlocked = blocked;
        const sp = this.node.getComponent(Sprite);
        if (sp) {
            sp.color = blocked
                ? new Color(110, 110, 110, 255)
                : new Color(255, 255, 255, 255);
        }
    }

    getBoundsWorld(): Rect {
        return this.node.getComponent(UITransform)!.getBoundingBoxToWorld();
    }
}

import { GameManager } from './GameManager';
