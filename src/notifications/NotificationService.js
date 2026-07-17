'use strict';

const { createEvent } = require('../events/DomainEvent');
const { EVENTS } = require('../events/definitions');

/**
 * NotificationService — the ONLY sanctioned way to notify anyone.
 *
 * Architectural rule (see ARCHITECTURE.md → Notifications): nothing in the
 * system ever calls an SMS/email/push provider directly. Instead, code creates
 * a NotificationCreated **event**. A future dispatcher subscribes and fans the
 * event out to providers (Push / SMS / Email / WhatsApp) via the queue layer.
 *
 * This keeps senders decoupled from channels, makes delivery observable/
 * auditable, and lets templates + provider choice become configuration.
 */
class NotificationService {
  /** @param {import('../events/EventBus').EventBus} eventBus */
  constructor(eventBus) {
    this.eventBus = eventBus;
  }

  /**
   * Enqueue a notification by publishing an event. Returns the event so callers
   * can correlate. NEVER performs delivery here.
   *
   * @param {import('../shared/context/RequestContext').RequestContext} ctx
   * @param {{ recipientId: string, channelHint?: string[], templateKey: string, data?: object }} input
   */
  async notify(ctx, input) {
    const event = createEvent(EVENTS.NOTIFICATION_CREATED, ctx, {
      recipientId: input.recipientId,
      channelHint: input.channelHint || ['push'],
      templateKey: input.templateKey,
      data: input.data || {},
    });
    await this.eventBus.publish(event);
    return event;
  }
}

module.exports = NotificationService;
