import { _decorator, Component, Node, Vec3 } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('SheepMove')
export class SheepMove extends Component {

    @property([Node])
    movePointsTrans: Node[] = [];

    @property
    moveSpeed: number = 120;

    private _points: Vec3[] = [];
    private _targetIndex: number = 1;
    private _swayTime: number = 0;
    private _facingDir: number = 1;

    start() {
        this._swayTime = Math.random() * Math.PI * 2;

        if (this.movePointsTrans.length < 2) return;

        this._points = this.movePointsTrans.map(p => p.getPosition());

        // 从第0个点出发
        this.node.setPosition(this._points[0]);
        this._targetIndex = 1;
    }

    update(deltaTime: number) {
        if (this._points.length < 2) return;

        this._swayTime += deltaTime;

        const target = this._points[this._targetIndex];
        const current = this.node.position;

        const dir = new Vec3();
        Vec3.subtract(dir, target, current);
        const dist = dir.length();

        if (dist < 2) {
            // 到达当前目标点，直接切换到下一个（无停顿）
            this.node.setPosition(target);
            this._targetIndex = (this._targetIndex + 1) % this._points.length;
        } else {
            // 匀速朝目标移动
            dir.normalize();
            const step = this.moveSpeed * deltaTime;
            const newPos = new Vec3(
                current.x + dir.x * step,
                current.y + dir.y * step,
                current.z
            );
            this.node.setPosition(newPos);

            // 根据X方向更新朝向
            if (Math.abs(dir.x) > 0.1) {
                this._facingDir = dir.x > 0 ? -1 : 1;
            }
        }

        // 轻微摇晃
        const swayAngle = Math.sin(this._swayTime * Math.PI * 2) * 2;
        this.node.angle = swayAngle;
        this.node.setScale(this._facingDir, 1);
    }
}
