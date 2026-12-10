import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AddHike } from './add-hike';
import { HikeMap } from './hike-map';
import { jobActive, type HarvestJob, type Hike } from './hike';

@Component({
  selector: 'app-hiking',
  imports: [DatePipe, RouterLink, HikeMap, AddHike],
  templateUrl: './hiking.html',
  styleUrl: './hiking.scss',
})
export class Hiking {
  protected readonly hikes = signal<Hike[]>([]);
  protected readonly job = signal<HarvestJob | null>(null);
  protected readonly checking = signal(false);
  protected readonly loading = signal(true);
  protected readonly cooldown = signal(false);
  protected readonly problem = signal('');
  protected readonly loaded = signal(false);
  protected readonly mapId = signal('');
  protected readonly adding = signal<Hike | null>(null);
  protected readonly saved = signal<{ hike: Hike; tripId: string; tripTitle: string } | null>(null);
  protected readonly running = computed(() => jobActive(this.job()));
  private readonly abort = new AbortController();
  private timer?: ReturnType<typeof setTimeout>;
  private endpoint = '';

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.abort.abort();
      clearTimeout(this.timer);
    });
    void this.refresh();
  }

  protected async refresh(): Promise<void> {
    clearTimeout(this.timer);
    this.loading.set(true);
    this.problem.set('');
    try {
      if (!this.endpoint) {
        const response = await this.request(new URL('harvest-config.json', document.baseURI));
        const config: { apiUrl: string } = await response.json();
        const apiUrl =
          config.apiUrl || (location.hostname === 'localhost' ? 'http://localhost:8787' : '');
        if (!apiUrl) {
          this.problem.set('The shared trail catalog has not been connected to this site yet.');
          return;
        }
        this.endpoint = apiUrl.replace(/\/$/, '') + '/api/parks/grand-teton/hiking';
      }
      const response = await this.request(this.endpoint);
      if (!response.ok) throw new Error('Catalog request failed');
      const result: { hikes: Hike[]; job: HarvestJob | null } = await response.json();
      this.hikes.set(result.hikes);
      this.loaded.set(true);
      this.updateJob(result.job);
    } catch {
      this.problem.set('The trail catalog is temporarily unavailable.');
    } finally {
      this.loading.set(false);
    }
  }

  protected async findMore(): Promise<void> {
    if (!this.endpoint || this.checking() || this.running() || this.cooldown()) return;
    this.checking.set(true);
    this.problem.set('');
    try {
      const response = await this.request(this.endpoint + '/harvest', 'POST');
      if (!response.ok && response.status !== 429) throw new Error('Harvest request failed');
      const result: { job: HarvestJob | null } = await response.json();
      this.updateJob(result.job);
      // Another visitor may have finished since the catalog was loaded.
      if (response.status === 429) await this.refresh();
    } catch {
      this.problem.set(
        'Could not confirm the harvest request. Refresh the catalog to check its status.',
      );
    } finally {
      this.checking.set(false);
    }
  }

  private updateJob(job: HarvestJob | null): void {
    if (this.abort.signal.aborted) return;
    clearTimeout(this.timer);
    this.job.set(job);
    const remaining = (job?.retryAt ?? 0) - Date.now();
    this.cooldown.set(remaining > 0);
    if (jobActive(job)) {
      this.timer = setTimeout(() => void this.poll(), 2500);
    } else if (remaining > 0) {
      this.timer = setTimeout(() => this.cooldown.set(false), remaining);
    }
  }

  private async poll(): Promise<void> {
    try {
      const response = await this.request(this.endpoint + '/harvest');
      if (!response.ok) throw new Error('Progress request failed');
      const result: { job: HarvestJob | null } = await response.json();
      if (jobActive(result.job)) {
        this.updateJob(result.job);
      } else {
        await this.refresh();
      }
    } catch {
      this.problem.set('Could not check harvest progress. Refresh the catalog to reconnect.');
    }
  }

  private request(url: string | URL, method = 'GET'): Promise<Response> {
    return fetch(url, {
      method,
      signal: AbortSignal.any([this.abort.signal, AbortSignal.timeout(10000)]),
    });
  }
}
