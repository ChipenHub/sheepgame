import { _decorator, AudioClip, AudioSource, Component, Button } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('AudioManager')
export class AudioManager extends Component {

    static instance: AudioManager = null;

    @property(AudioClip)
    clickButtonAudio: AudioClip = null;
    @property(AudioClip)
    clickBlockAudio: AudioClip = null;
    @property(AudioClip)
    gameOverAudio: AudioClip = null;
    @property(AudioClip)
    getScoreAudio: AudioClip = null;
    @property(AudioClip)
    backgroundAudio: AudioClip = null;

    // 需要绑定点击音效的按钮（拖入）
    @property([Button])
    buttons: Button[] = [];

    private _audioSource: AudioSource = null;

    onLoad() {
        AudioManager.instance = this;
    }

    start() {
        this._audioSource = this.node.getComponent(AudioSource) ?? this.node.addComponent(AudioSource);

        if (this.backgroundAudio) {
            this._audioSource.clip = this.backgroundAudio;
            this._audioSource.loop = true;
            this._audioSource.play();
        }

        for (const btn of this.buttons) {
            btn.node.on('click', this.onButtonClick, this);
        }
    }

    private onButtonClick() {
        this.playSound(this.clickButtonAudio);
    }

    playSound(clip: AudioClip) {
        if (!clip || !this._audioSource) return;
        this._audioSource.playOneShot(clip);
    }

    playClickButton() { this.playSound(this.clickButtonAudio); }
    playClickBlock()  { this.playSound(this.clickBlockAudio); }
    playGameOver()    { this.playSound(this.gameOverAudio); }
    playGetScore()    { this.playSound(this.getScoreAudio); }
}
