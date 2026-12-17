/* global oxilayPage */
// Use editor slots so the inserter, other builders and the page title keep their space.
wp.domReady( () => {
	const { createElement: h, Fragment } = wp.element;
	const { __ } = wp.i18n;
	const title = __( 'Edit with Oxilay', 'oxilay' );
	const Status =
		wp.editor?.PluginPostStatusInfo || wp.editPost?.PluginPostStatusInfo;
	const MenuItem =
		wp.editor?.PluginMoreMenuItem || wp.editPost?.PluginMoreMenuItem;
	let unsubscribe;
	function open() {
		const editor = wp.data.select( 'core/editor' );
		if ( editor.isSavingPost() || editor.isEditedPostDirty() ) {
			wp.data
				.dispatch( 'core/notices' )
				.createNotice(
					'warning',
					__(
						'Save your WordPress changes before opening Oxilay.',
						'oxilay'
					),
					{ id: 'oxilay-unsaved' }
				);
			// A save or undo can clear the pending change without a page reload.
			if ( ! unsubscribe ) {
				unsubscribe = wp.data.subscribe( () => {
					if (
						! editor.isSavingPost() &&
						! editor.isEditedPostDirty()
					) {
						unsubscribe();
						unsubscribe = undefined;
						wp.data
							.dispatch( 'core/notices' )
							.removeNotice( 'oxilay-unsaved' );
					}
				}, 'core/editor' );
			}
			return;
		}
		window.location.assign( oxilayPage.url );
	}
	wp.plugins.registerPlugin( 'oxilay-edit-page', {
		icon: 'edit',
		render: () =>
			h(
				Fragment,
				null,
				Status &&
					h(
						Status,
						null,
						h(
							wp.components.Button,
							{
								id: 'oxilay-edit-page',
								variant: 'primary',
								onClick: open,
							},
							title
						)
					),
				MenuItem &&
					h( MenuItem, { icon: 'edit', onClick: open }, title )
			),
	} );
} );
