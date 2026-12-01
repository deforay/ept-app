import { ChangeDetectionStrategy, Component, NgZone, OnDestroy, OnInit } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Platform } from '@ionic/angular';
import { Market } from '@awesome-cordova-plugins/market/ngx';
import { Subscription } from 'rxjs';

import {
  AppUpdateService,
  PLAY_STORE_PACKAGE,
  PLAY_STORE_URL,
  PlayUpdateEvent,
  playUpdates,
} from '../../service/app-update/app-update.service';

type PlayUpdateState = 'available' | 'downloading' | 'ready' | null;

/**
 * Tells the user a newer e-PT is out. On a Play install it downloads the update in the
 * background and offers a restart into it; otherwise it links to the Play listing.
 */
@Component({
  selector: 'app-update-notice',
  imports: [MatIconModule],
  templateUrl: './update-notice.component.html',
  styleUrls: ['./update-notice.component.scss'],
  // State changes arrive from Play's callbacks and the version lookup, not from inputs or
  // template events, so the OnPush default would never show them.
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class UpdateNoticeComponent implements OnInit, OnDestroy {
  // The newer version published on Google Play, when there is one.
  newerVersion: string | null = null;
  // Play's own in-app update. Null when Play does not answer, as for a non-Play install;
  // the notice then links to the Play listing instead.
  playUpdate: PlayUpdateState = null;
  playProgress = 0;

  private resume?: Subscription;

  constructor(
    private appUpdate: AppUpdateService,
    private market: Market,
    private platform: Platform,
    private zone: NgZone,
  ) { }

  ngOnInit() {
    this.check();
    // Devices keep e-PT open for days; look again whenever it comes back to the foreground.
    this.resume = this.platform.resume.subscribe(() => this.zone.run(() => this.check()));
  }

  ngOnDestroy() {
    this.resume?.unsubscribe();
  }

  get visible(): boolean {
    return this.playUpdate === 'downloading' || this.playUpdate === 'ready'
      || (!this.appUpdate.dismissed && (!!this.playUpdate || !!this.newerVersion));
  }

  async check() {
    if (this.appUpdate.dismissed) {
      return;
    }
    // Play and the published version are asked separately, so a slow version file does not
    // hold back what Play says.
    this.checkPlay();
    const newer = await this.appUpdate.newerPublishedVersion(await this.appUpdate.installedVersion());
    // Later may have been tapped while the lookup ran.
    this.newerVersion = this.appUpdate.dismissed ? null : newer;
  }

  private async checkPlay() {
    if (this.playUpdate === 'downloading') {
      return;
    }
    const play = await playUpdates.state();
    // A download started while Play was being asked is newer than its answer. (Read afresh:
    // the field can change during the await.)
    if (this.currentPlayUpdate() === 'downloading') {
      return;
    }
    // A download already finished stays as it is when a recheck fails.
    if (this.playUpdate === 'ready' && play === null) {
      return;
    }
    this.zone.run(() => { this.playUpdate = play; });
    if (play === 'downloading') {
      playUpdates.listen(this.onPlayUpdateEvent, () => this.zone.run(() => { this.playUpdate = 'available'; }));
    }
  }

  private currentPlayUpdate(): PlayUpdateState {
    return this.playUpdate;
  }

  startPlayUpdate() {
    this.playUpdate = 'downloading';
    this.playProgress = 0;
    playUpdates.start(this.onPlayUpdateEvent, () => this.zone.run(() => { this.playUpdate = 'available'; }));
  }

  private onPlayUpdateEvent = (e: PlayUpdateEvent) => this.zone.run(() => {
    if (e.status === 'downloading' && e.total > 0) {
      this.playUpdate = 'downloading';
      this.playProgress = Math.round((e.bytes / e.total) * 100);
    } else if (e.status === 'downloaded') {
      this.playUpdate = 'ready';
    } else if (e.status === 'canceled' || e.status === 'failed') {
      this.playUpdate = 'available';
    }
  });

  restartIntoUpdate() {
    // Play keeps the downloaded package, so a failed restart leaves Restart in place to try again.
    playUpdates.complete().catch(() => this.zone.run(() => { this.playUpdate = 'ready'; }));
  }

  openPlayStore() {
    // The Play app when the market plugin is there; the listing in a browser otherwise.
    this.market.open(PLAY_STORE_PACKAGE).catch(() => window.open(PLAY_STORE_URL, '_system'));
  }

  dismiss() {
    this.appUpdate.dismissed = true;
    this.newerVersion = null;
    if (this.playUpdate !== 'downloading' && this.playUpdate !== 'ready') {
      this.playUpdate = null;
    }
  }
}
