/* global oxilayPage */
wp.domReady( () => {
	const action = document.createElement( 'a' );
	action.href = oxilayPage.url;
	action.className = 'components-button is-primary';
	action.id = 'oxilay-edit-page';
	action.textContent = wp.i18n.__( 'Edit with Oxilay', 'oxilay' );
	action.onclick = ( event ) => {
		const editor = wp.data.select( 'core/editor' );
		if ( editor.isSavingPost() || editor.isEditedPostDirty() ) {
			event.preventDefault();
			wp.data
				.dispatch( 'core/notices' )
				.createNotice(
					'warning',
					wp.i18n.__(
						'Save your WordPress changes before opening Oxilay.',
						'oxilay'
					),
					{ id: 'oxilay-unsaved' }
				);
		}
	};
	function mount() {
		if ( action.isConnected ) {
			return;
		}
		document
			.querySelector(
				'.editor-header__toolbar, .edit-post-header-toolbar, .editor-header__settings'
			)
			?.append( action );
	}
	mount();
	new MutationObserver( mount ).observe( document.body, {
		childList: true,
		subtree: true,
	} );
} );
