import { _decorator, Component, Node, director, Button } from 'cc';
import { GAME_EVENT_ENUM } from './Enum';
const { ccclass, property } = _decorator;

@ccclass('MenuManager')
export class MenuManager extends Component {

    // 菜单根节点（挂载这个脚本的节点，或单独的菜单Panel）
    @property(Node)
    menuPanel: Node = null;

    // 游戏场景名称（在构建设置里填写的场景名）
    @property
    gameSceneName: string = 'Game';

    @property(Button)
    startButton: Button = null;

    start() {
        if (this.startButton) {
            this.startButton.node.on('click', this.onStartClick, this);
        }
    }

    onStartClick() {
        director.loadScene(this.gameSceneName);
    }
}
